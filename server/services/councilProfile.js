// councilProfile.js
// Step 3: Use Redis JSON for user/council profiles, votes, and metadata

import redis from './redisClient.js';

export async function setCouncilProfile(userId, profile) {
  // Store council profile as JSON
  await redis.sendCommand(['JSON.SET', `council:profile:${userId}`, '$', JSON.stringify(profile)]);
}

export async function getCouncilProfile(userId) {
  const result = await redis.sendCommand(['JSON.GET', `council:profile:${userId}`]);
  return result ? JSON.parse(result) : null;
}

export async function setCouncilVote(userId, jobId, vote) {
  // Store vote as JSON
  await redis.sendCommand(['JSON.SET', `council:vote:${userId}:${jobId}`, '$', JSON.stringify(vote)]);
}

export async function getCouncilVote(userId, jobId) {
  const result = await redis.sendCommand(['JSON.GET', `council:vote:${userId}:${jobId}`]);
  return result ? JSON.parse(result) : null;
}
