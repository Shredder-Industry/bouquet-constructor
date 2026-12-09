const test = require('node:test');
const assert = require('node:assert/strict');
const { createMemoryStore, createRedisStore, storeFromEnv } = require('../api/_limits.js');

test('memory store counts per key and forgets a key after its ttl', async () => {
  let t = 0;
  const store = createMemoryStore(() => t);
  assert.equal(await store.incr('a', 1, 1000), 1);
  assert.equal(await store.incr('a', 2, 1000), 3);
  assert.equal(await store.incr('b', 1, 1000), 1);
  t = 1001;
  assert.equal(await store.incr('a', 1, 1000), 1);
});

test('redis store sends INCRBY + PEXPIRE as one REST pipeline with the bearer token', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => [{ result: 7 }, { result: 1 }] };
  };
  const store = createRedisStore({ url: 'https://eu1-x.upstash.io/', token: 'tok', fetchImpl });
  assert.equal(await store.incr('rl:ip:1.1.1.1:5', 2, 600000), 7);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://eu1-x.upstash.io/pipeline');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers.authorization, 'Bearer tok');
  assert.deepEqual(JSON.parse(calls[0].init.body), [['INCRBY', 'rl:ip:1.1.1.1:5', '2'], ['PEXPIRE', 'rl:ip:1.1.1.1:5', '600000']]);
});

test('redis store throws when the REST call fails or returns an error', async () => {
  const bad = createRedisStore({ url: 'https://x.upstash.io', token: 't', fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  await assert.rejects(bad.incr('k', 1, 1000));
  const err = createRedisStore({ url: 'https://x.upstash.io', token: 't', fetchImpl: async () => ({ ok: true, json: async () => [{ error: 'WRONGTYPE' }, { result: 1 }] }) });
  await assert.rejects(err.incr('k', 1, 1000));
});

test('storeFromEnv picks Redis from Vercel KV or Upstash variables, memory otherwise', () => {
  assert.equal(storeFromEnv({ KV_REST_API_URL: 'https://a.upstash.io', KV_REST_API_TOKEN: 't' }).kind, 'redis');
  assert.equal(storeFromEnv({ UPSTASH_REDIS_REST_URL: 'https://a.upstash.io', UPSTASH_REDIS_REST_TOKEN: 't' }).kind, 'redis');
  assert.equal(storeFromEnv({}).kind, 'memory');
  assert.equal(storeFromEnv({ KV_REST_API_URL: 'https://a.upstash.io' }).kind, 'memory');
});

test('redis store throws when PEXPIRE fails, so a counter never lives without a ttl', async () => {
  const store = createRedisStore({ url: 'https://x.upstash.io', token: 't', fetchImpl: async () => ({ ok: true, json: async () => [{ result: 1 }, { error: 'ERR' }] }) });
  await assert.rejects(store.incr('k', 1, 1000));
});

test('storeFromEnv refuses plain http and fails closed in Vercel production without Redis', async () => {
  assert.equal(storeFromEnv({ KV_REST_API_URL: 'http://a.upstash.io', KV_REST_API_TOKEN: 't' }).kind, 'memory');
  const prod = storeFromEnv({ VERCEL_ENV: 'production' });
  assert.equal(prod.kind, 'missing');
  await assert.rejects(prod.incr('k', 1, 1000));
  assert.equal(storeFromEnv({ VERCEL_ENV: 'preview' }).kind, 'memory');
});
