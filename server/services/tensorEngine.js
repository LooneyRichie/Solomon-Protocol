// RedisAI ML integration for recruiter page analysis
export async function runRecruiterML(html) {
  try {
    // Extract key features from HTML/URL for ML analysis
    const features = extractRecruiterFeatures(html);
    
    // Try to use RedisAI if available, otherwise fall back to pattern matching
    try {
      // Convert features to tensor format for RedisAI
      const inputTensor = features.map(f => {
        const val = parseFloat(f);
        return isNaN(val) ? 0.0 : val;
      });
      
      // Ensure we have a valid tensor with at least 1 element
      if (inputTensor.length === 0) {
        inputTensor.push(0.0);
      }
      
      // Validate all tensor values are finite
      const validTensor = inputTensor.map(v => isFinite(v) ? v : 0.0);
      
      // Store tensor in Redis - fixed dimensions as integers
      const tensorKey = `recruiter_input_${Date.now()}`;
      const tensorDimensions = ['1', validTensor.length.toString()]; // [batch_size, features]
      
      await redis.sendCommand([
        'AI.TENSORSET', tensorKey, 'FLOAT', ...tensorDimensions,
        ...validTensor.map(v => v.toString())
      ]);
      
      // For now, simulate ML inference (in production, you'd load a real model)
      // await redis.sendCommand(['AI.MODELEXECUTE', 'recruiter_classifier', 'INPUTS', '1', tensorKey, 'OUTPUTS', '1', 'output']);
      
      // Clean up tensor
      await redis.del(tensorKey);
      
      // Simulate ML result based on features
      const suspiciousScore = calculateSuspiciousScore(validTensor);
      
      if (suspiciousScore > 0.8) {
        return { prediction: 'fake', confidence: suspiciousScore };
      } else if (suspiciousScore > 0.6) {
        return { prediction: 'suspicious', confidence: suspiciousScore };
      } else if (suspiciousScore < 0.3) {
        return { prediction: 'legitimate', confidence: 1 - suspiciousScore };
      } else {
        return { prediction: 'unknown', confidence: 0.5 };
      }
      
    } catch (redisError) {
      console.log('RedisAI not available, using pattern matching:', redisError.message);
      return patternBasedAnalysis(html);
    }
    
  } catch (error) {
    console.error('Error in runRecruiterML:', error);
    return { prediction: 'error', confidence: 0.0 };
  }
}

// Extract numerical features from HTML content for ML analysis
function extractRecruiterFeatures(html) {
  const features = [];
  
  // Feature 1: Suspicious keyword density
  const suspiciousKeywords = ['$2.000+', 'must check inbox hourly', 'reply from here:', 'full time dm setter', 'fake', 'scam', 'bot'];
  const suspiciousCount = suspiciousKeywords.filter(keyword => html.toLowerCase().includes(keyword.toLowerCase())).length;
  features.push(suspiciousCount / suspiciousKeywords.length);
  
  // Feature 2: Professional keyword density  
  const professionalKeywords = ['recruiter', 'hr', 'talent', 'hiring', 'verified', 'premium', 'linkedin', 'experience'];
  const professionalCount = professionalKeywords.filter(keyword => html.toLowerCase().includes(keyword.toLowerCase())).length;
  features.push(professionalCount / professionalKeywords.length);
  
  // Feature 3: URL legitimacy score
  const legitimateDomains = ['linkedin.com', 'indeed.com', 'glassdoor.com', 'monster.com'];
  const hasLegitDomain = legitimateDomains.some(domain => html.includes(domain)) ? 1 : 0;
  features.push(hasLegitDomain);
  
  // Feature 4: Content length (normalized)
  features.push(Math.min(html.length / 10000, 1.0));
  
  // Feature 5: HTML structure complexity
  const htmlTags = (html.match(/<[^>]+>/g) || []).length;
  features.push(Math.min(htmlTags / 100, 1.0));
  
  return features;
}

// Calculate suspicious score based on features
function calculateSuspiciousScore(features) {
  const [suspiciousKeywords, professionalKeywords, legitimateDomain, contentLength, htmlComplexity] = features;
  
  // Weighted scoring
  let score = 0;
  score += suspiciousKeywords * 0.4;  // High weight for suspicious keywords
  score -= professionalKeywords * 0.2; // Professional keywords reduce suspicion
  score -= legitimateDomain * 0.3;     // Legitimate domain reduces suspicion
  score += (1 - contentLength) * 0.1;  // Very short content is suspicious
  score += (1 - htmlComplexity) * 0.1; // Simple HTML is suspicious
  
  return Math.max(0, Math.min(1, score));
}

// Fallback pattern-based analysis
function patternBasedAnalysis(html) {
  if (/bot|scam|fake|must check inbox hourly|reply from here:|full time dm setter/i.test(html)) {
    return { prediction: 'fake', confidence: 0.95 };
  }
  if (/trusted|verified|recommend|recruiter|hr|talent/i.test(html)) {
    return { prediction: 'legitimate', confidence: 0.85 };
  }
  return { prediction: 'unknown', confidence: 0.5 };
}
import redis from './redisClient.js';
import crypto from 'crypto';


// Dummy embedding function (replace with real model for production)
function embedJob(job) {
  // Simple hash-based vector for demo
  const str = `${job.title} ${job.company} ${job.location} ${job.description}`;
  const hash = crypto.createHash('sha256').update(str).digest();
  // Convert hash to float array
  return Array.from(hash).slice(0, 16).map(v => v / 255);
}

// Example usage: Store all job tensors after aggregation
// import { storeJobTensors } from './tensorEngine.js';
// await storeJobTensors(jobs);

// Example usage: Retrieve tensor for a specific job
// import { getJobTensor } from './tensorEngine.js';
// const tensor = await getJobTensor('Software Engineer', 'Mythic Inc.');

export async function storeJobTensors(jobs) {
  for (const job of jobs) {
    const vector = embedJob(job);
    // Store in RedisAI as a tensor
    // Key: job:vector:<title>:<company>
    const key = `job:vector:${job.title.replace(/\s+/g,'_')}:${job.company.replace(/\s+/g,'_')}`;
    await redis.sendCommand(['AI.TENSORSET', key, 'FLOAT', '1', String(vector.length), ...vector.map(String)]);
  }
}

export async function getJobTensor(title, company) {
  const key = `job:vector:${title.replace(/\s+/g,'_')}:${company.replace(/\s+/g,'_')}`;
  const tensor = await redis.sendCommand(['AI.TENSORGET', key, 'VALUES']);
  return tensor;
}
// tensorEngine.js
// Calculates risk-reward tensors using Redis vector operations


// Example backend route (Express):
// import { aggregateJobs } from './jobAggregator.js';
// import { storeJobTensors, getJobTensor } from './tensorEngine.js';
// app.get('/api/jobs/aggregate-and-embed', async (req, res) => {
//   const jobs = await aggregateJobs();
//   await storeJobTensors(jobs);
//   // Optionally return tensors for the first job
//   if (jobs.length > 0) {
//     const tensor = await getJobTensor(jobs[0].title, jobs[0].company);
//     res.json({ job: jobs[0], tensor });
//   } else {
//     res.json({ jobs: [] });
//   }
// });
