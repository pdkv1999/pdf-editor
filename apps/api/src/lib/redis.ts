import { Redis } from '@upstash/redis';

let client: Redis | null = null;

function getClient(): Redis | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  if (!client) {
    client = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return client;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const redis = getClient();
    if (!redis) return null;
    return await redis.get<T>(key);
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 3600): Promise<void> {
  try {
    const redis = getClient();
    if (!redis) return;
    await redis.setex(key, ttlSeconds, value);
  } catch {
    // Non-fatal
  }
}

export async function cacheDel(key: string): Promise<void> {
  try {
    const redis = getClient();
    if (!redis) return;
    await redis.del(key);
  } catch {
    // Non-fatal
  }
}

export async function hset(key: string, field: string, value: string): Promise<void> {
  try {
    const redis = getClient();
    if (!redis) return;
    await redis.hset(key, { [field]: value });
  } catch {
    // Non-fatal
  }
}

export async function hdel(key: string, field: string): Promise<void> {
  try {
    const redis = getClient();
    if (!redis) return;
    await redis.hdel(key, field);
  } catch {
    // Non-fatal
  }
}
