/* /api/realistic — photorealistic bouquet photo via fal.ai queue (Seedream models).
   POST {image, composition}  → submits one queue job per model in FAL_MODELS → {jobs: [{label, job} | {label, error}]}
   GET  ?job=<token>          → {status: 'pending'} | {status: 'done', image, mime}
   Queue + polling keeps every request short, so slow models (Pro takes ~100 s) fit Vercel's function limit.
   Vercel Function (Node, CommonJS). The key lives only in env FAL_KEY. */

const { validateRequest, buildPrompt } = require('../js/realistic.js');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const net = require('node:net');
const { storeFromEnv } = require('./_limits.js');

const CATALOG = applyShop(LIBRARY, SHOP);

/* Allowed models; FAL_MODELS picks some of these keys, in order. The final version keeps one. */
const MODELS = {
  'seedream-5-pro': { id: 'bytedance/seedream/v5/pro/edit', label: 'Seedream 5.0 Pro' },
  'seedream-5.5': { id: 'bytedance/seedream/v5.5/edit', label: 'Seedream 5.5' },
  'seedream-5-flash': { id: 'bytedance/seedream/v5/flash/edit', label: 'Seedream 5.0 Flash' },
};
const DEFAULT_MODELS = 'seedream-5-pro,seedream-5.5';
const FAL_QUEUE = 'https://queue.fal.run/';
const FAL_MEDIA_HOST = /^https:\/\/([a-z0-9-]+\.)*fal\.media\//;
const OUTPUT_SIZE = { width: 960, height: 1280 }; /* 3:4 like the snapshot; 1.23 MP, below the 1536² price tier of Pro */
const TIMEOUT_MS = 20_000;
const MAX_JOB_TOKEN = 2000;
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DAILY_LIMIT = 100; /* paid generations per UTC day for the whole site; FAL_DAILY_LIMIT overrides */
const MSG_GENERIC = 'Сервис временно недоступен, попробуйте позже';
const MSG_NO_IMAGE = 'Не получилось создать фото, попробуйте ещё раз';
const MSG_RATE = 'Слишком много запросов, попробуйте через несколько минут';
const MSG_DAILY = 'Фото «вживую» на сегодня закончились, попробуйте завтра';
const MSG_BAD_JOB = 'Некорректный запрос';

/* Vercel sets x-real-ip / x-forwarded-for itself. Only a valid IP becomes part of a counter key;
   IPv6 is cut to its /64, since one client usually owns the whole prefix. */
function clientIp(req) {
  const h = (req.headers) || {};
  const raw = String(h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0]).trim();
  const kind = net.isIP(raw);
  if (kind === 4) return raw;
  if (kind === 6) return `${expandIpv6(raw).slice(0, 4).join(':')}::/64`;
  return 'unknown';
}

/* '2001:db8::1' → ['2001','db8','0','0','0','0','0','1'] (zone and embedded IPv4 tail are irrelevant to the /64). */
function expandIpv6(ip) {
  const [head, tail = ''] = ip.split('%')[0].toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const gap = ip.includes('::') ? Array(Math.max(0, 8 - left.length - right.length)).fill('0') : [];
  return [...left, ...gap, ...right].map(g => g.replace(/^0+(?=.)/, ''));
}

/* Fixed-window counters in a shared store: per IP (anti-burst) and per UTC day for the whole site (spend cap). */
function createLimits(store, now, env) {
  const parsed = Number.parseInt(env.FAL_DAILY_LIMIT, 10);
  const dailyLimit = Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_DAILY_LIMIT;
  return {
    async allowIp(ip) {
      const window = Math.floor(now() / RATE_WINDOW_MS);
      return (await store.incr(`rl:ip:${ip}:${window}`, 1, RATE_WINDOW_MS)) <= RATE_LIMIT;
    },
    async allowSpend(generations) {
      const day = new Date(now()).toISOString().slice(0, 10);
      return (await store.incr(`rl:day:${day}`, generations, DAY_MS + RATE_WINDOW_MS)) <= dailyLimit;
    },
  };
}

function activeModels(env) {
  return String(env.FAL_MODELS || DEFAULT_MODELS).split(',').map(s => s.trim()).filter(k => MODELS[k]);
}

const encodeJob = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');

/* A token is only trusted if it names an active model and points back at fal's queue. */
function decodeJob(token, env) {
  if (typeof token !== 'string' || token.length === 0 || token.length > MAX_JOB_TOKEN) return null;
  try {
    const job = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    const ok = job && activeModels(env).includes(job.k)
      && typeof job.s === 'string' && job.s.startsWith(FAL_QUEUE)
      && typeof job.r === 'string' && job.r.startsWith(FAL_QUEUE);
    return ok ? job : null;
  } catch {
    return null;
  }
}

async function falFetch(fetchImpl, url, key, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetchImpl(url, { ...init, headers: { authorization: `Key ${key}`, ...(init.headers || {}) }, signal: controller.signal });
    return { resp, body: await resp.json().catch(() => null) };
  } finally {
    clearTimeout(timer);
  }
}

async function submit({ fetchImpl, key, modelKey, prompt, imageB64 }) {
  const model = MODELS[modelKey];
  try {
    const { resp, body } = await falFetch(fetchImpl, `${FAL_QUEUE}${model.id}`, key, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, image_urls: [`data:image/png;base64,${imageB64}`], image_size: OUTPUT_SIZE, num_images: 1, output_format: 'jpeg' }),
    });
    if (!resp.ok || !body || !body.status_url || !body.response_url) {
      console.error('[realistic] fal submit failed', modelKey, resp.status, JSON.stringify(body).slice(0, 300));
      return { label: model.label, error: MSG_NO_IMAGE };
    }
    return { label: model.label, job: encodeJob({ k: modelKey, s: body.status_url, r: body.response_url }) };
  } catch (err) {
    console.error('[realistic] fal submit error', modelKey, err);
    return { label: model.label, error: MSG_NO_IMAGE };
  }
}

function parseDataUri(url) {
  const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(url);
  return m ? { image: m[2], mime: m[1].toLowerCase() } : null;
}

async function downloadImage(reply, fetchImpl) {
  const first = reply && Array.isArray(reply.images) ? reply.images[0] : null;
  const url = first && typeof first.url === 'string' ? first.url : '';
  if (url.startsWith('data:')) return parseDataUri(url);
  if (!FAL_MEDIA_HOST.test(url)) return null;
  const resp = await fetchImpl(url);
  if (!resp.ok) return null;
  const mime = (first.content_type || (resp.headers && resp.headers.get('content-type')) || 'image/jpeg').split(';')[0];
  return { image: Buffer.from(await resp.arrayBuffer()).toString('base64'), mime };
}

async function handlePost(req, res, { fetchImpl, key, env, limits }) {
  if (!(await limits.allowIp(clientIp(req)))) return res.status(429).json({ error: MSG_RATE });
  const checked = validateRequest(CATALOG, req.body);
  if (!checked.ok) return res.status(checked.status).json({ error: checked.error });
  const models = activeModels(env);
  if (!(await limits.allowSpend(models.length))) return res.status(429).json({ error: MSG_DAILY });
  const prompt = buildPrompt(checked.comp);
  const jobs = await Promise.all(models.map(modelKey => submit({ fetchImpl, key, modelKey, prompt, imageB64: req.body.image })));
  if (!jobs.some(j => j.job)) return res.status(502).json({ error: MSG_NO_IMAGE });
  return res.status(200).json({ jobs });
}

async function handleGet(req, res, { fetchImpl, key, env }) {
  const job = decodeJob(req.query && req.query.job, env);
  if (!job) return res.status(400).json({ error: MSG_BAD_JOB });
  try {
    const status = await falFetch(fetchImpl, job.s, key);
    const state = status.body && status.body.status;
    if (state === 'IN_QUEUE' || state === 'IN_PROGRESS') return res.status(200).json({ status: 'pending' });
    const result = state === 'COMPLETED' ? await falFetch(fetchImpl, job.r, key) : null;
    const photo = result && result.resp.ok ? await downloadImage(result.body, fetchImpl) : null;
    if (!photo) {
      console.error('[realistic] fal job without image', job.k, state, JSON.stringify(result && result.body).slice(0, 300));
      return res.status(502).json({ error: MSG_NO_IMAGE });
    }
    return res.status(200).json({ status: 'done', ...photo });
  } catch (err) {
    console.error('[realistic] fal poll error', job.k, err);
    return res.status(502).json({ error: MSG_NO_IMAGE });
  }
}

function createHandler({ fetchImpl = globalThis.fetch, env = process.env, now = Date.now, store } = {}) {
  const limits = createLimits(store || storeFromEnv(env, { now }), now, env);
  return async function handler(req, res) {
    if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).json({ error: 'Метод не поддерживается' });
    const key = env.FAL_KEY;
    if (!key) {
      console.error('[realistic] FAL_KEY is not set');
      return res.status(500).json({ error: MSG_GENERIC });
    }
    const ctx = { fetchImpl, key, env, limits };
    if (req.method === 'GET') return handleGet(req, res, ctx);
    try {
      return await handlePost(req, res, ctx);
    } catch (err) {
      console.error('[realistic] limit store error', err); /* fail closed: no paid call without a working counter */
      return res.status(503).json({ error: MSG_GENERIC });
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports.MODELS = MODELS;
module.exports.config = { maxDuration: 30 };
