import Redis from 'ioredis';

let redis: Redis;
let pub: Redis;
let sub: Redis;

export async function connectRedis() {
  const url = process.env.REDIS_URL || 'redis://localhost:6379';

  redis = new Redis(url);
  pub = new Redis(url);
  sub = new Redis(url);

  redis.on('connect', () => console.log('✅ Connected to Redis'));
  redis.on('error', (err) => console.error('Redis error:', err));

  return redis;
}

export function getRedis(): Redis {
  if (!redis) throw new Error('Redis not connected');
  return redis;
}

export function getRedisPub(): Redis {
  return pub;
}

export function getRedisSub(): Redis {
  return sub;
}
