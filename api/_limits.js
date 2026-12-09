/* Counters for /api/realistic limits. The underscore keeps Vercel from turning this file into a function.
   Redis (Vercel KV / Upstash REST) is shared by every function instance, so a burst spread over
   instances still hits one counter. Without Redis env vars it falls back to per-instance memory
   (fine for local dev, best-effort only in production). */

const REDIS_TIMEOUT_MS = 3000;

/**
 * @param {() => number} now
 * @returns {{kind: 'memory', incr: (key: string, by: number, ttlMs: number) => Promise<number>}}
 */
function createMemoryStore(now) {
  const counters = new Map(); /* owned by the store; expired keys are pruned on every write */
  return {
    kind: 'memory',
    async incr(key, by, ttlMs) {
      const t = now();
      counters.forEach((c, k) => { if (c.expires <= t) counters.delete(k); });
      const prev = counters.get(key);
      const next = { count: (prev ? prev.count : 0) + by, expires: prev ? prev.expires : t + ttlMs };
      counters.set(key, next);
      return next.count;
    },
  };
}

/**
 * @param {{url: string, token: string, fetchImpl: typeof fetch}} opts
 * @returns {{kind: 'redis', incr: (key: string, by: number, ttlMs: number) => Promise<number>}}
 */
function createRedisStore({ url, token, fetchImpl }) {
  const endpoint = `${url.replace(/\/+$/, '')}/pipeline`;
  return {
    kind: 'redis',
    async incr(key, by, ttlMs) {
      const resp = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify([['INCRBY', key, String(by)], ['PEXPIRE', key, String(ttlMs)]]),
        signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
      });
      if (!resp.ok) throw new Error(`limit store HTTP ${resp.status}`);
      const body = await resp.json();
      const [first, second] = Array.isArray(body) ? body : [];
      if (!first || first.error || !Number.isInteger(first.result)) throw new Error('limit store: bad INCRBY reply');
      if (!second || second.error) throw new Error('limit store: bad PEXPIRE reply'); /* a key without ttl would never reset */
      return first.result;
    },
  };
}

/* Production without a shared store would silently bring back per-instance limits, so it refuses instead. */
function createMissingStore() {
  return { kind: 'missing', async incr() { throw new Error('limit store is not configured: set KV_REST_API_URL/KV_REST_API_TOKEN'); } };
}

/** Vercel KV and the Upstash integration name the same REST endpoint differently. */
function storeFromEnv(env, { fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token && url.startsWith('https://')) return createRedisStore({ url, token, fetchImpl });
  return env.VERCEL_ENV === 'production' ? createMissingStore() : createMemoryStore(now);
}

module.exports = { createMemoryStore, createRedisStore, storeFromEnv };
