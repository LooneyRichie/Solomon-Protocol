// marketMetrics.js
// Step 4: Use Redis for job market volatility and recruiter activity
// Fallback to regular Redis when TimeSeries module is not available

import redis from './redisClient.js';

export async function addJobVolatility(timestamp, value) {
  try {
    // Try TimeSeries first
    await redis.sendCommand(['TS.ADD', 'jobVolatility', String(timestamp), String(value)]);
  } catch (error) {
    // Fallback: Use a sorted set with timestamp as score
    await redis.zAdd('jobVolatility', { score: timestamp, value: `${timestamp}:${value}` });
  }
}

export async function getJobVolatility(start, end) {
  try {
    // Try TimeSeries first
    const result = await redis.sendCommand(['TS.RANGE', 'jobVolatility', String(start), String(end)]);
    return result;
  } catch (error) {
    // Fallback: Use sorted set range
    const result = await redis.zRangeByScore('jobVolatility', '-inf', '+inf', { 
      WITHSCORES: true 
    });
    
    // Convert to TimeSeries format [[timestamp, value], ...]
    const tsData = [];
    for (let i = 0; i < result.length; i += 2) {
      const [timestamp, value] = result[i].split(':');
      tsData.push([parseInt(timestamp), parseFloat(value)]);
    }
    
    return tsData;
  }
}

export async function addRecruiterActivity(recruiter, timestamp, value) {
  try {
    // Try TimeSeries first
    await redis.sendCommand(['TS.ADD', `recruiterActivity:${recruiter}`, String(timestamp), String(value)]);
  } catch (error) {
    // Fallback: Use a sorted set
    await redis.zAdd(`recruiterActivity:${recruiter}`, { score: timestamp, value: `${timestamp}:${value}` });
  }
}

export async function getRecruiterActivity(recruiter, start, end) {
  try {
    // Try TimeSeries first
    const result = await redis.sendCommand(['TS.RANGE', `recruiterActivity:${recruiter}`, String(start), String(end)]);
    return result;
  } catch (error) {
    // Fallback: Use sorted set range
    const result = await redis.zRangeByScore(`recruiterActivity:${recruiter}`, '-inf', '+inf', { 
      WITHSCORES: true 
    });
    
    // Convert to TimeSeries format [[timestamp, value], ...]
    const tsData = [];
    for (let i = 0; i < result.length; i += 2) {
      const [timestamp, value] = result[i].split(':');
      tsData.push([parseInt(timestamp), parseFloat(value)]);
    }
    
    return tsData;
  }
}

// Add some sample volatility data on startup
export async function initSampleData() {
  const now = Date.now();
  const samples = [
    [now - 3600000, 85.2], // 1 hour ago
    [now - 1800000, 92.1], // 30 min ago
    [now - 900000, 78.5],  // 15 min ago
    [now - 300000, 88.9],  // 5 min ago
    [now, 95.7]            // now
  ];
  
  for (const [timestamp, value] of samples) {
    await addJobVolatility(timestamp, value);
  }
}
