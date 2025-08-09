// recruiterPatterns.js
// Step 5: Use Redis Bloom filters and Count-Min Sketch for recruiter pattern and review analysis

import redis from './redisClient.js';

// Bloom filter for recruiter pattern repetition
export async function addRecruiterPattern(pattern) {
  // BF.ADD recruiterBloom <pattern>
  await redis.sendCommand(['BF.ADD', 'recruiterBloom', pattern]);
}

export async function checkRecruiterPattern(pattern) {
  // BF.EXISTS recruiterBloom <pattern>
  const result = await redis.sendCommand(['BF.EXISTS', 'recruiterBloom', pattern]);
  return result === 1;
}

// Count-Min Sketch for review themes
export async function incrementReviewTheme(theme) {
  // CMS.INCRBY reviewCountMin <theme> 1
  await redis.sendCommand(['CMS.INCRBY', 'reviewCountMin', theme, '1']);
}

export async function queryReviewTheme(theme) {
  // CMS.QUERY reviewCountMin <theme>
  const result = await redis.sendCommand(['CMS.QUERY', 'reviewCountMin', theme]);
  return result && result.length ? result[0] : 0;
}
