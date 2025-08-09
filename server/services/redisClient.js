// redisClient.js
// Step 1: Set up RedisAI and Redis 8 client for Solomon Protocol backend

import { createClient } from 'redis';

const redis = createClient({
  url: 'redis://localhost:6381'
});

redis.on('error', err => console.error('Redis Client Error', err));

await redis.connect();

export default redis;
