// jobAggregator.js
// Aggregates jobs from multiple public APIs, normalizes, deduplicates, and returns unified job objects
// SOLOMON PROTOCOL: REAL JOBS ONLY - NO MOCK DATA

import fetch from 'node-fetch';

// Country extraction helper function
function extractCountryFromLocation(location) {
  if (!location) return null;
  
  const countryMappings = {
    'USA': 'United States',
    'US': 'United States',
    'United States': 'United States',
    'UK': 'United Kingdom',
    'United Kingdom': 'United Kingdom',
    'Canada': 'Canada',
    'CA': 'Canada',
    'Australia': 'Australia',
    'AU': 'Australia',
    'Germany': 'Germany',
    'DE': 'Germany',
    'France': 'France',
    'FR': 'France',
    'Netherlands': 'Netherlands',
    'NL': 'Netherlands',
    'Singapore': 'Singapore',
    'SG': 'Singapore',
    'Hong Kong': 'Hong Kong',
    'HK': 'Hong Kong',
    'India': 'India',
    'IN': 'India',
    'Japan': 'Japan',
    'JP': 'Japan',
    'Remote': 'Remote/Global',
    'Worldwide': 'Remote/Global'
  };
  
  const locationLower = location.toLowerCase();
  
  // Check for direct matches
  for (const [key, value] of Object.entries(countryMappings)) {
    if (locationLower.includes(key.toLowerCase())) {
      return value;
    }
  }
  
  // Check for common patterns
  if (locationLower.includes('remote')) return 'Remote/Global';
  if (locationLower.includes('worldwide')) return 'Remote/Global';
  if (locationLower.includes('global')) return 'Remote/Global';
  
  return null;
}


// Simple in-memory rate limit (per source, per minute)
const lastFetch = {};
const RATE_LIMIT_MS = 30 * 1000; // 30 seconds (increased to reduce API calls)

// Simple cache for jobs
let jobsCache = null;
let cacheTimestamp = 0;
const CACHE_DURATION_MS = 10 * 60 * 1000; // 10 minutes (increased cache time)

const sources = [
  // RemoteOK - Global remote jobs (ALL INDUSTRIES)
  {
    name: 'RemoteOK',
    url: 'https://remoteok.com/api',
    headers: { 'User-Agent': 'SolomonProtocol/1.0', 'Accept': 'application/json' },
    map: job => job.position && job.company ? ({
      title: job.position,
      company: job.company,
      url: job.url || '',
      location: job.location || 'Remote',
      country: extractCountryFromLocation(job.location) || 'Remote/Global',
      tags: job.tags || [],
      description: job.description || '',
      source: 'RemoteOK',
      salary: job.salary_min ? `$${job.salary_min}${job.salary_max ? `-$${job.salary_max}` : '+'}` : null,
      postedDate: job.date || job.created_at || job.posted || null,
      originalId: job.id || job.slug || `${job.position}-${job.company}`.replace(/\s+/g, '-').toLowerCase()
    }) : null
  },
  // Jobs2Careers - USA jobs (ALL INDUSTRIES)
  {
    name: 'Jobs2Careers',
    url: 'https://api.jobs2careers.com/api/search.php?format=json&q=&l=&sort=date&start=0&limit=50', // No specific search - ALL jobs
    headers: { 'User-Agent': 'SolomonProtocol/1.0', 'Accept': 'application/json' },
    map: job => job.jobtitle && job.company ? ({
      title: job.jobtitle,
      company: job.company,
      url: job.url || '',
      location: job.formattedLocation || job.city || '',
      country: extractCountryFromLocation(job.formattedLocation || job.city) || job.country || 'United States',
      tags: job.jobtype ? [job.jobtype] : [],
      description: job.snippet || '',
      source: 'Jobs2Careers',
      salary: job.salary || null,
      postedDate: job.date || null,
      originalId: job.jobkey || `${job.jobtitle}-${job.company}`.replace(/\s+/g, '-').toLowerCase()
    }) : null
  },
  // USAJobs - US Government jobs (ALL DEPARTMENTS)
  {
    name: 'USAJobs',
    url: 'https://data.usajobs.gov/api/search', // No keyword filter - ALL government jobs
    headers: { 
      'User-Agent': 'SolomonProtocol/1.0', 
      'Accept': 'application/json',
      'Authorization-Key': 'YOUR_USAJOBS_API_KEY'
    },
    map: job => job.MatchedObjectDescriptor ? ({
      title: job.MatchedObjectDescriptor.PositionTitle,
      company: job.MatchedObjectDescriptor.OrganizationName,
      url: job.MatchedObjectDescriptor.ApplyURI?.[0] || '',
      location: job.MatchedObjectDescriptor.PositionLocationDisplay || '',
      country: 'United States',
      tags: [job.MatchedObjectDescriptor.PositionSchedule?.[0]?.Name, job.MatchedObjectDescriptor.PositionOfferingType?.[0]?.Name].filter(Boolean),
      description: job.MatchedObjectDescriptor.UserArea?.Details?.JobSummary || '',
      source: 'USAJobs',
      salary: job.MatchedObjectDescriptor.PositionRemuneration?.[0]?.Description || null,
      postedDate: job.MatchedObjectDescriptor.PublicationStartDate || null,
      originalId: job.MatchedObjectDescriptor.PositionID
    }) : null
  },
  // GitHub Jobs - Tech jobs globally
  {
    name: 'GitHub Jobs',
    url: 'https://jobs.github.com/positions.json', // All tech jobs, no filters
    headers: { 'User-Agent': 'SolomonProtocol/1.0', 'Accept': 'application/json' },
    map: job => job.title && job.company ? ({
      title: job.title,
      company: job.company,
      url: job.url || '',
      location: job.location || '',
      country: extractCountryFromLocation(job.location) || 'Remote/Global',
      tags: [job.type].filter(Boolean),
      description: job.description || '',
      source: 'GitHub Jobs',
      salary: null,
      postedDate: job.created_at || null,
      originalId: job.id
    }) : null
  },
  {
    name: 'AngelList',
    url: 'https://angel.co/api/1/jobs?filter_data[\"locations\"][]=1692-remote',
    headers: { 'User-Agent': 'SolomonProtocol/1.0', 'Accept': 'application/json' },
    map: job => job.title && job.startup ? ({
      title: job.title,
      company: job.startup.name,
      url: `https://angel.co/jobs/${job.id}`,
      location: job.startup.locations?.[0]?.display_name || 'Remote',
      country: extractCountryFromLocation(job.startup.locations?.[0]?.display_name) || 'Remote/Global',
      tags: job.tags?.map(tag => tag.display_name) || [],
      description: job.description || '',
      source: 'AngelList',
      salary: job.salary_min ? `$${job.salary_min}${job.salary_max ? `-$${job.salary_max}` : '+'}` : null,
      postedDate: job.created_at || null,
      originalId: job.id.toString()
    }) : null
  },
  {
    name: 'Reed UK',
    url: 'https://www.reed.co.uk/api/1.0/search?keywords=medical%20coding&locationName=&distanceFromLocation=15&resultsToTake=20',
    headers: { 
      'User-Agent': 'SolomonProtocol/1.0', 
      'Accept': 'application/json',
      'Authorization': 'Basic ' + Buffer.from('api_key_placeholder:').toString('base64')
    },
    map: job => job.jobTitle && job.employerName ? ({
      title: job.jobTitle,
      company: job.employerName,
      url: job.jobUrl || '',
      location: job.locationName || 'UK',
      country: 'United Kingdom',
      tags: [job.jobType, job.contractType].filter(Boolean),
      description: job.jobDescription || '',
      source: 'Reed UK',
      salary: job.minimumSalary ? `£${job.minimumSalary}${job.maximumSalary ? `-£${job.maximumSalary}` : '+'}` : null,
      postedDate: job.date || null,
      originalId: job.jobId?.toString() || `${job.jobTitle}-${job.employerName}`.replace(/\s+/g, '-').toLowerCase()
    }) : null
  },
  {
    name: 'Seek Australia',
    url: 'https://chalice-search-api.cloud.seek.com.au/search',
    headers: { 
      'User-Agent': 'SolomonProtocol/1.0',
      'Accept': 'application/json'
    },
    method: 'GET',
    params: {
      keywords: 'medical coding healthcare',
      where: '',
      seekSelectAllPages: true
    },
    map: job => job.title && job.advertiser ? ({
      title: job.title,
      company: job.advertiser.description,
      url: `https://www.seek.com.au/job/${job.id}`,
      location: job.location || 'Australia',
      country: 'Australia',
      tags: job.classification ? [job.classification.description] : [],
      description: job.teaser || '',
      source: 'Seek Australia',
      salary: job.salary || null,
      postedDate: job.listingDate || null,
      originalId: job.id?.toString() || `${job.title}-${job.advertiser.description}`.replace(/\s+/g, '-').toLowerCase()
    }) : null
  },
  {
    name: 'Indeed Canada',
    url: 'https://ca.indeed.com/viewsource?jk=',
    headers: { 'User-Agent': 'SolomonProtocol/1.0', 'Accept': 'application/json' },
    // Note: This would need to be combined with Indeed's job search API
    map: job => job.title && job.company ? ({
      title: job.title,
      company: job.company,
      url: job.url || '',
      location: job.location || 'Canada',
      country: 'Canada',
      tags: job.jobTypes || [],
      description: job.summary || '',
      source: 'Indeed Canada',
      salary: job.salary || null,
      postedDate: job.date || null,
      originalId: job.jobkey || `${job.title}-${job.company}`.replace(/\s+/g, '-').toLowerCase()
    }) : null
  },
  {
    name: 'StepStone Germany',
    url: 'https://www.stepstone.de/5/ergebnisse.html?what=medical%20coding&where=',
    headers: { 'User-Agent': 'SolomonProtocol/1.0', 'Accept': 'application/json' },
    map: job => job.title && job.company ? ({
      title: job.title,
      company: job.company,
      url: job.url || '',
      location: job.location || 'Germany',
      country: 'Germany',
      tags: job.jobType ? [job.jobType] : [],
      description: job.description || '',
      source: 'StepStone Germany',
      salary: job.salary || null,
      postedDate: job.postedDate || null,
      originalId: `${job.title}-${job.company}`.replace(/\s+/g, '-').toLowerCase()
    }) : null
  }
];

export async function aggregateJobs({ title, company, level, query, country } = {}) {
  // Check cache first - return cached results if recent and no specific filters
  const now = Date.now();
  if (jobsCache && (now - cacheTimestamp) < CACHE_DURATION_MS && !query && !country && !title && !company) {
    console.log('Returning cached jobs:', jobsCache.length);
    return jobsCache;
  }

  // SOLOMON PROTOCOL: REAL JOBS ONLY - NO MOCK DATA
  // To reduce rate limiting, fetch from only 1-2 sources per request
  let allJobs = [];
  console.log('Solomon Protocol: Fetching REAL jobs from live APIs (rate-limited)...');
  
  // Rotate through sources to avoid overwhelming APIs
  const availableSources = sources.filter(source => {
    const timeSinceLastFetch = now - (lastFetch[source.name] || 0);
    return timeSinceLastFetch >= RATE_LIMIT_MS;
  });
  
  // Limit to 2 sources per request to prevent rate limit issues
  const sourcesToFetch = availableSources.slice(0, 2);
  console.log(`Fetching from ${sourcesToFetch.length} sources:`, sourcesToFetch.map(s => s.name));
  
  // Fetch from selected sources only
  for (const source of sourcesToFetch) {
    try {
      console.log(`Fetching from ${source.name}...`);
      
      let fetchOptions = {
        headers: source.headers,
        timeout: 5000 // 5 second timeout
      };
      
      if (source.method === 'POST') {
        fetchOptions.method = 'POST';
        fetchOptions.body = source.body;
        fetchOptions.headers['Content-Type'] = 'application/json';
      }
      
      let url = source.url;
      if (source.params) {
        const params = new URLSearchParams(source.params);
        url += (url.includes('?') ? '&' : '?') + params.toString();
      }
      
      const response = await fetch(url, fetchOptions);
      lastFetch[source.name] = now;
      
      if (!response.ok) {
        console.log(`${source.name} returned ${response.status} - skipping`);
        continue;
      }
      
      const data = await response.json();
      console.log(`${source.name} returned ${Array.isArray(data) ? data.length : 'non-array'} items`);
      
      // Parse response based on source
      let jobs = [];
      if (source.name === 'RemoteOK') {
        jobs = Array.isArray(data) ? data.slice(1) : []; // Skip metadata
      } else if (source.name === 'Jobs2Careers') {
        jobs = data.results || [];
      } else if (source.name === 'USAJobs') {
        jobs = data.SearchResult?.SearchResultItems || [];
      } else if (source.name === 'GitHub Jobs') {
        jobs = Array.isArray(data) ? data : [];
      } else if (source.name === 'AngelList') {
        jobs = data.jobs || [];
      } else if (source.name === 'Reed UK') {
        jobs = data.results || [];
      } else if (source.name === 'Seek Australia') {
        jobs = data.data || [];
      } else if (source.name === 'StepStone Germany') {
        jobs = data.jobs || [];
      }
      
      const mappedJobs = jobs.map(source.map).filter(Boolean);
      allJobs.push(...mappedJobs);
      console.log(`Added ${mappedJobs.length} real jobs from ${source.name}`);
      
    } catch (error) {
      console.error(`Error fetching from ${source.name}:`, error.message);
      continue;
    }
  }

  // If no jobs from APIs (due to rate limits), show informative message
  if (allJobs.length === 0) {
    console.log('No jobs fetched from APIs due to rate limits - using cached data or showing message');
    // Return cached data if available, even if older
    if (jobsCache && jobsCache.length > 0) {
      console.log('Returning older cached jobs:', jobsCache.length);
      return jobsCache;
    }
  }

  // Apply filters to real jobs
  if (title) {
    allJobs = allJobs.filter(job => 
      job.title.toLowerCase().includes(title.toLowerCase())
    );
  }
  
  if (company) {
    allJobs = allJobs.filter(job => 
      job.company.toLowerCase().includes(company.toLowerCase())
    );
  }
  
  if (country) {
    allJobs = allJobs.filter(job => 
      job.country && job.country.toLowerCase().includes(country.toLowerCase())
    );
  }
  
  if (query) {
    allJobs = allJobs.filter(job => 
      job.title.toLowerCase().includes(query.toLowerCase()) ||
      job.company.toLowerCase().includes(query.toLowerCase()) ||
      job.description.toLowerCase().includes(query.toLowerCase()) ||
      job.tags.some(tag => tag.toLowerCase().includes(query.toLowerCase()))
    );
  }
  
  if (level) {
    allJobs = allJobs.filter(job => 
      job.tags.some(tag => tag.toLowerCase().includes(level.toLowerCase())) ||
      job.description.toLowerCase().includes(level.toLowerCase())
    );
  }
  
  // Deduplicate by normalized title+company+location
  const deduped = [];
  const seen = new Set();
  for (const job of allJobs) {
    const key = `${(job.title||'').toLowerCase()}|${(job.company||'').toLowerCase()}|${(job.location||'').toLowerCase()}`;
    if (!seen.has(key)) {
      deduped.push(job);
      seen.add(key);
    }
  }
  
  // Update cache only if we got new jobs
  if (deduped.length > 0) {
    jobsCache = deduped;
    cacheTimestamp = Date.now();
    console.log(`Solomon Protocol: ${deduped.length} legitimate jobs found and cached`);
  }
  
  return deduped;
}
