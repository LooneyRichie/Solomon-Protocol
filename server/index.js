import express from 'express';
import fetch from 'node-fetch';
import { aggregateJobs } from './services/jobAggregator.js';
import { runRecruiterML } from './services/tensorEngine.js';
import { getJobVolatility, addJobVolatility, initSampleData } from './services/marketMetrics.js';
import redis from './services/redisClient.js';

const app = express();
app.use(express.json());

// Ghost job tracking - Redis keys for persistent job monitoring
const GHOST_JOB_KEY = 'ghost:job:tracking';
const GHOST_THRESHOLD_DAYS = 45; // Jobs posted for more than 45 days are suspicious (increased from 30)
const OVEREXPOSURE_THRESHOLD = 25; // Seen more than 25 times across scrapes
const SUSPICIOUS_DAYS = 21; // Start watching after 21 days
const MIN_SCRAPES_FOR_GHOST = 10; // Need at least 10 separate scrapes to consider ghost

// Track job posting duration and frequency
async function trackJobPosting(jobId, title, company, originalPostedDate = null) {
  try {
    const key = `${GHOST_JOB_KEY}:${jobId}`;
    const exists = await redis.exists(key);
    
    if (!exists) {
      // First time seeing this job - track it
      const now = Date.now();
      let actualPostedDate = now; // Default to now
      
      // If we have the original posting date from the job platform, use it
      if (originalPostedDate) {
        // Handle different date formats
        if (typeof originalPostedDate === 'string') {
          const parsed = new Date(originalPostedDate);
          if (!isNaN(parsed.getTime())) {
            actualPostedDate = parsed.getTime();
          }
        } else if (typeof originalPostedDate === 'number') {
          actualPostedDate = originalPostedDate * 1000; // Convert Unix timestamp to milliseconds
        }
      }
      
      await redis.hSet(key, {
        title: title || 'Unknown',
        company: company || 'Unknown',
        firstSeen: now.toString(),
        lastSeen: now.toString(),
        seenCount: '1',
        originalPostedDate: actualPostedDate.toString(),
        source: 'platform_data'
      });
      await redis.expire(key, 60 * 60 * 24 * 90); // Expire after 90 days
    } else {
      // Update existing job tracking
      await redis.hIncrBy(key, 'seenCount', 1);
      await redis.hSet(key, 'lastSeen', Date.now().toString());
      
      // Reset TTL to keep active jobs tracked
      await redis.expire(key, 60 * 60 * 24 * 90);
    }
  } catch (error) {
    console.error('Error tracking job posting:', error);
  }
}

// Clean up old job tracking data periodically
async function cleanupOldJobTracking() {
  try {
    const pattern = `${GHOST_JOB_KEY}:*`;
    const keys = await redis.keys(pattern);
    const now = Date.now();
    let cleanedCount = 0;
    
    for (const key of keys) {
      const jobData = await redis.hGetAll(key);
      if (!jobData.lastSeen) continue;
      
      const daysSinceLastSeen = (now - parseInt(jobData.lastSeen)) / (1000 * 60 * 60 * 24);
      
      // Remove jobs not seen in 60 days (they're likely removed from job boards)
      if (daysSinceLastSeen > 60) {
        await redis.del(key);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      console.log(`Cleaned up ${cleanedCount} old job tracking records`);
    }
  } catch (error) {
    console.error('Error cleaning up job tracking:', error);
  }
}

// Check if job is a potential ghost job with improved logic
async function checkGhostJob(jobId) {
  try {
    const key = `${GHOST_JOB_KEY}:${jobId}`;
    const jobData = await redis.hGetAll(key);
    
    if (!jobData.firstSeen) return { isGhost: false, reason: 'new', confidence: 'none' };
    
    const now = Date.now();
    const firstSeenDate = parseInt(jobData.firstSeen);
    const originalPostedDate = parseInt(jobData.originalPostedDate) || firstSeenDate;
    const seenCount = parseInt(jobData.seenCount) || 1;
    
    // Calculate days since ORIGINAL posting (not when we first saw it)
    const daysSinceOriginalPosting = (now - originalPostedDate) / (1000 * 60 * 60 * 24);
    const daysSinceFirstSeen = (now - firstSeenDate) / (1000 * 60 * 60 * 24);
    
    // IMPROVED Ghost job detection logic:
    // Only flag as ghost if MULTIPLE red flags are present
    
    // Red Flag 1: Very old posting (45+ days)
    const isVeryOld = daysSinceOriginalPosting > GHOST_THRESHOLD_DAYS;
    
    // Red Flag 2: Excessive exposure across many scrapes
    const isOverexposed = seenCount > OVEREXPOSURE_THRESHOLD && daysSinceFirstSeen > 7;
    
    // Red Flag 3: Persistent posting (seen frequently over time)
    const isPersistent = seenCount > 15 && daysSinceOriginalPosting > 14;
    
    // Red Flag 4: Unreasonably long posting period
    const isUnreasonablyLong = daysSinceOriginalPosting > 60; // 2 months
    
    // GHOST JOB: Multiple red flags present
    if ((isVeryOld && isPersistent) || (isOverexposed && daysSinceOriginalPosting > 21) || isUnreasonablyLong) {
      return { 
        isGhost: true, 
        reason: isUnreasonablyLong ? 'ancient_posting' : 'overexposed_persistent',
        daysSincePosted: Math.round(daysSinceOriginalPosting),
        seenCount,
        confidence: 'high',
        flags: {
          veryOld: isVeryOld,
          overexposed: isOverexposed,
          persistent: isPersistent,
          unreasonablyLong: isUnreasonablyLong
        }
      };
    }
    
    // SUSPICIOUS: Single red flag but not definitive ghost yet
    if (daysSinceOriginalPosting > SUSPICIOUS_DAYS || (seenCount > 12 && daysSinceFirstSeen > 5)) {
      return { 
        isGhost: false, 
        reason: 'suspicious',
        daysSincePosted: Math.round(daysSinceOriginalPosting),
        seenCount,
        confidence: 'medium',
        flags: {
          aging: daysSinceOriginalPosting > SUSPICIOUS_DAYS,
          frequentlySeen: seenCount > 12
        }
      };
    }
    
    // NORMAL: Fresh job or limited exposure
    return { 
      isGhost: false, 
      reason: 'normal',
      daysSincePosted: Math.round(daysSinceOriginalPosting),
      seenCount,
      confidence: 'low',
      flags: {}
    };
  } catch (error) {
    console.error('Error checking ghost job:', error);
    return { isGhost: false, reason: 'error' };
  }
}

// Root route for welcome message
app.get('/', (req, res) => {
  res.send(`
    <div style="font-family:Montserrat,Arial,sans-serif;background:#222;color:#fff;padding:2rem;min-height:100vh;">
      <h2 style="color:#00ffcc;text-shadow:0 2px 8px #005566;">Solomon Protocol Backend is running</h2>
      <p>Welcome to the Solomon Protocol API. Choose an option:</p>
      <ul style="list-style:none;padding:0;">
        <li style="margin-bottom:1rem;"><a href="/api/jobs/all" style="color:#00ffcc;font-size:1.2rem;text-decoration:underline;">View Job Listings (JSON)</a></li>
      </ul>
      <p style="margin-top:2rem;color:#ffcccb;font-size:1.1rem;">"Solomon doesn't just find work. He finds your work—the kind that builds legacies, protects energy, and honors truth."</p>
      <div style="margin-top:2rem;padding:1rem;background:#333;border-radius:8px;">
        <h3 style="color:#00ffcc;">🤖 RedisAI Integration Active</h3>
        <p style="color:#ccc;">✅ ML-powered fake recruiter detection<br/>✅ Job quality tensor analysis<br/>✅ Real-time pattern recognition</p>
      </div>
    </div>
  `);
});

// Schedule cleanup every 24 hours
setInterval(cleanupOldJobTracking, 24 * 60 * 60 * 1000);

// Initial cleanup on startup (after a delay)
setTimeout(cleanupOldJobTracking, 5000);

// Main job aggregation route with ghost job detection
app.get('/api/jobs/all', async (req, res) => {
  try {
    console.log('Jobs endpoint called...');
    const { query, title, company, level, country, page, limit } = req.query;
    console.log('Search params:', { query, title, company, level, country, page, limit });
    
    // Parse pagination parameters
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 20;
    const offset = (pageNum - 1) * limitNum;
    
    console.log('Pagination:', { pageNum, limitNum, offset });
    
    const jobs = await aggregateJobs({ query, title, company, level, country });
    console.log('Jobs aggregated:', jobs.length);
    
    // Apply pagination to the jobs
    const totalJobs = jobs.length;
    const paginatedJobs = jobs.slice(offset, offset + limitNum);
    
    // Enhance jobs with ghost job detection
    const enhancedJobs = await Promise.all(paginatedJobs.map(async (job) => {
      const jobId = job.originalId || job.id || `${job.title}-${job.company}`.replace(/\s+/g, '-').toLowerCase();
      
      // Track this job posting (now with original posted date if available)
      await trackJobPosting(jobId, job.title, job.company, job.postedDate);
      
      // Check if it's a ghost job
      const ghostCheck = await checkGhostJob(jobId);
      
      return {
        ...job,
        ghostJobData: ghostCheck
      };
    }));
    
    // Return paginated response
    res.json({
      jobs: enhancedJobs,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(totalJobs / limitNum),
        totalJobs: totalJobs,
        jobsPerPage: limitNum,
        hasNext: offset + limitNum < totalJobs,
        hasPrev: pageNum > 1
      },
      total: totalJobs
    });
  } catch (error) {
    console.error('Error fetching jobs:', error);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// Ghost job statistics endpoint
app.get('/api/ghost-jobs/stats', async (req, res) => {
  try {
    const pattern = `${GHOST_JOB_KEY}:*`;
    const keys = await redis.keys(pattern);
    
    const stats = {
      totalTracked: keys.length,
      ghostJobs: 0,
      suspiciousJobs: 0,
      normalJobs: 0,
      examples: []
    };
    
    // Analyze each tracked job
    for (const key of keys.slice(0, 100)) { // Limit to 100 for performance
      const jobData = await redis.hGetAll(key);
      if (!jobData.firstSeen) continue;
      
      const daysSincePosted = (Date.now() - parseInt(jobData.firstSeen)) / (1000 * 60 * 60 * 24);
      const seenCount = parseInt(jobData.seenCount) || 1;
      
      if (daysSincePosted > GHOST_THRESHOLD_DAYS && seenCount > 10) {
        stats.ghostJobs++;
        if (stats.examples.length < 5) {
          stats.examples.push({
            title: jobData.title,
            company: jobData.company,
            daysSincePosted: Math.round(daysSincePosted),
            seenCount,
            status: 'ghost'
          });
        }
      } else if (seenCount > 20 || daysSincePosted > 15) {
        stats.suspiciousJobs++;
        if (stats.examples.length < 5) {
          stats.examples.push({
            title: jobData.title,
            company: jobData.company,
            daysSincePosted: Math.round(daysSincePosted),
            seenCount,
            status: 'suspicious'
          });
        }
      } else {
        stats.normalJobs++;
      }
    }
    
    res.json(stats);
  } catch (error) {
    console.error('Error getting ghost job stats:', error);
    res.status(500).json({ error: 'Failed to get ghost job statistics' });
  }
});

// Test endpoint to seed ghost job data for demonstration
app.post('/api/ghost-jobs/seed', async (req, res) => {
  try {
    const now = Date.now();
    const thirtyDaysAgo = now - (30 * 24 * 60 * 60 * 1000);
    const fortyfiveDaysAgo = now - (45 * 24 * 60 * 60 * 1000);
    
    // Create some fake ghost jobs for testing
    const ghostJobs = [
      {
        id: 'ghost-1',
        title: 'Senior Developer - Multiple Openings',
        company: 'TechCorp Staffing',
        postedDate: fortyfiveDaysAgo,
        seenCount: 25
      },
      {
        id: 'ghost-2', 
        title: 'Work From Home Opportunity',
        company: 'Remote Solutions Inc',
        postedDate: thirtyDaysAgo,
        seenCount: 18
      },
      {
        id: 'ghost-3',
        title: 'Entry Level - Any Experience Welcome',
        company: 'Growing Tech Company',
        postedDate: thirtyDaysAgo + (7 * 24 * 60 * 60 * 1000), // 23 days ago
        seenCount: 12
      }
    ];
    
    for (const job of ghostJobs) {
      const key = `${GHOST_JOB_KEY}:${job.id}`;
      await redis.hSet(key, {
        title: job.title,
        company: job.company,
        firstSeen: (job.postedDate + (24 * 60 * 60 * 1000)).toString(), // First seen 1 day after posting
        lastSeen: now.toString(),
        seenCount: job.seenCount.toString(),
        originalPostedDate: job.postedDate.toString(),
        source: 'test_data'
      });
      await redis.expire(key, 60 * 60 * 24 * 90);
    }
    
    res.json({ message: 'Ghost job test data seeded successfully', count: ghostJobs.length });
  } catch (error) {
    console.error('Error seeding ghost job data:', error);
    res.status(500).json({ error: 'Failed to seed ghost job data' });
  }
});

// Debug endpoint to test RemoteOK directly
app.get('/api/debug/remoteok', async (req, res) => {
  try {
    const response = await fetch('https://remoteok.com/api', {
      headers: { 'User-Agent': 'SolomonProtocol/1.0', 'Accept': 'application/json' }
    });
    const data = await response.json();
    console.log('RemoteOK raw data length:', data.length);
    res.json({ 
      totalJobs: data.length, 
      firstJob: data[1], // Skip the first metadata object
      lastUpdate: data[0]?.last_updated 
    });
  } catch (error) {
    console.error('RemoteOK API error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Recruiter Analysis Endpoint - POST /api/recruiters
app.post('/api/recruiters', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    console.log('Analyzing recruiter page:', url);
    
    // Fetch the recruiter page content
    let html = '';
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'SolomonProtocol/1.0' }
      });
      html = await response.text();
    } catch (fetchError) {
      console.error('Error fetching URL:', fetchError.message);
      // Continue with analysis using URL patterns if fetch fails
    }

    // Run RedisAI ML analysis
    const redisAiResult = await runRecruiterML(html + ' ' + url);
    
    // Pattern-based analysis for additional signals
    const reasons = [];
    let label = 'unknown';
    
    // Check for fake recruiter patterns
    if (url.includes('linkedin.com/in/') && (
      html.includes('must check inbox hourly') ||
      html.includes('reply from here:') ||
      html.includes('full time dm setter') ||
      html.includes('$2.000+ monthly') ||
      /fake|scam|bot/i.test(html)
    )) {
      label = 'fake';
      reasons.push('Contains typical fake recruiter language patterns');
    }
    
    // Check for suspicious domain patterns
    if (!url.includes('linkedin.com') && !url.includes('indeed.com') && 
        !url.includes('glassdoor.com') && /\.(tk|ml|ga|cf)$/i.test(url)) {
      label = 'suspicious';
      reasons.push('Uses suspicious domain extension');
    }
    
    // Check for good signals
    if (url.includes('linkedin.com') && (
      html.includes('verified') ||
      html.includes('premium') ||
      /recruiter|hr|talent|hiring/i.test(html)
    )) {
      label = label === 'unknown' ? 'legitimate' : label;
      reasons.push('LinkedIn profile with professional indicators');
    }
    
    // Use RedisAI prediction if we don't have a strong pattern match
    if (label === 'unknown') {
      label = redisAiResult.prediction;
      reasons.push(`ML prediction: ${redisAiResult.confidence * 100}% confidence`);
    }

    const result = {
      url,
      label,
      reasons,
      redisAiResult,
      timestamp: new Date().toISOString()
    };

    console.log('Recruiter analysis result:', result);
    res.json(result);
    
  } catch (error) {
    console.error('Error analyzing recruiter:', error);
    res.status(500).json({ error: 'Failed to analyze recruiter', details: error.message });
  }
});

// Market Metrics Endpoints
app.get('/api/metrics/volatility', async (req, res) => {
  try {
    const { start = '-', end = '+' } = req.query;
    console.log('Fetching market volatility...');
    
    // Initialize sample data if needed
    await initSampleData();
    
    const volatilityData = await getJobVolatility(start, end);
    console.log('Market volatility data points:', volatilityData.length);
    
    res.json({
      volatility: volatilityData || [],
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching market volatility:', error);
    res.status(500).json({ 
      error: 'Failed to fetch market volatility', 
      details: error.message,
      volatility: [] // Fallback empty data
    });
  }
});

// Council Voting Endpoints
app.post('/api/council/vote', async (req, res) => {
  try {
    const { userId, jobId, vote } = req.body;
    
    if (!userId || !jobId || !vote) {
      return res.status(400).json({ error: 'Missing required fields: userId, jobId, vote' });
    }

    // Validate vote value
    const validVotes = ['good', 'bad', 'fake'];
    if (!validVotes.includes(vote)) {
      return res.status(400).json({ error: 'Invalid vote. Must be: good, bad, or fake' });
    }

    console.log(`Council vote submitted for job ${jobId} by user ${userId}: ${vote}`);
    
    // Store vote in Redis (in production, you might use a database)
    const voteKey = `council_vote:${userId}:${jobId}`;
    await redis.set(voteKey, JSON.stringify({
      userId,
      jobId,
      vote,
      timestamp: new Date().toISOString()
    }), { EX: 86400 }); // Expire after 24 hours
    
    res.json({
      success: true,
      message: 'Council vote recorded',
      vote,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Error recording council vote:', error);
    res.status(500).json({ error: 'Failed to record council vote', details: error.message });
  }
});

app.get('/api/council/vote', async (req, res) => {
  try {
    const { userId, jobId } = req.query;
    
    if (!userId || !jobId) {
      return res.status(400).json({ error: 'Missing required query parameters: userId, jobId' });
    }

    const voteKey = `council_vote:${userId}:${jobId}`;
    const voteData = await redis.get(voteKey);
    
    if (!voteData) {
      return res.json({ message: 'No vote found for this job', vote: null });
    }
    
    const parsedVote = JSON.parse(voteData);
    res.json({ vote: parsedVote });
    
  } catch (error) {
    console.error('Error retrieving council vote:', error);
    res.status(500).json({ error: 'Failed to retrieve council vote', details: error.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
