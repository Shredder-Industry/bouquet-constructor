/* fal.ai queue client shared by the photo generators (tools/gen-flowers-fal.mjs, tools/gen-wraps-fal.mjs): submit one job,
   wait for it, download its images. The key is passed in (from .env.local), never printed. */

const QUEUE = 'https://queue.fal.run/';
const MEDIA_HOST = /^https:\/\/([a-z0-9-]+\.)*fal\.media\//;
const POLL_MS = 3000, MAX_WAIT_MS = 240_000;
/* GETs (status, result, download) are retried on network errors; a submit is not, a retry could pay twice */
const RETRIES = 3;
/* a few jobs at a time: 32 parallel uploads of 2 MB reference images dropped connections */
export const FAL_CONCURRENCY = 4;

async function retry(fn) {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (err) {
      if (i >= RETRIES || !/fetch failed/.test(err.message)) throw err;
      await new Promise(r => setTimeout(r, POLL_MS * i));
    }
  }
}

async function falOnce(key, url, init) {
  const resp = await fetch(url, { ...init, headers: { authorization: `Key ${key}`, 'content-type': 'application/json', ...(init.headers || {}) } });
  const body = await resp.json().catch(() => null);
  if (!resp.ok) throw new Error(`fal ${resp.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

const fal = (key, url, init = {}) => (init.method ? falOnce(key, url, init) : retry(() => falOnce(key, url, init)));

/** submit one queue job (paid: never retried) @returns {Promise<{request_id: string, status_url: string, response_url: string}>} */
export async function falSubmit(key, model, input) {
  const { request_id, status_url, response_url } = await fal(key, `${QUEUE}${model}`, { method: 'POST', body: JSON.stringify(input) });
  if (!request_id || !status_url || !response_url) throw new Error('fal: submit answered without request urls');
  return { request_id, status_url, response_url };
}

/** wait for a submitted job (the request info falSubmit gave) and fetch it @returns {Promise<object>} the model's whole response */
export async function falWait(key, sub, label, maxWaitMs = MAX_WAIT_MS) {
  /* the key goes with these urls: a request file edited by hand must not send it elsewhere */
  for (const u of [sub.status_url, sub.response_url]) {
    if (typeof u !== 'string' || !u.startsWith(QUEUE)) throw new Error(`${label}: request url is not on ${QUEUE}`);
  }
  const start = Date.now();
  for (;;) {
    if (Date.now() - start > maxWaitMs) throw new Error(`${label}: timed out`);
    await new Promise(r => setTimeout(r, POLL_MS));
    const { status } = await fal(key, sub.status_url);
    if (status === 'COMPLETED') break;
    if (status !== 'IN_QUEUE' && status !== 'IN_PROGRESS') throw new Error(`${label}: status ${status}`);
  }
  return fal(key, sub.response_url);
}

/** submit one queue job and wait for it @returns {Promise<object>} the model's whole response */
export async function falResult(key, model, input, label, maxWaitMs = MAX_WAIT_MS) {
  return falWait(key, await falSubmit(key, model, input), label, maxWaitMs);
}

/** download a file fal made (only from its media host) @returns {Promise<Buffer>} */
export function falDownload(url, label) {
  if (!MEDIA_HOST.test(url)) throw new Error(`${label}: unexpected host in ${url}`);
  return retry(async () => Buffer.from(await (await fetch(url)).arrayBuffer()));
}

/** submit one queue job, wait for it, download every image @returns {Promise<Buffer[]>} */
export async function falRun(key, model, input, label) {
  const result = await falResult(key, model, input, label);
  const urls = (result.images || []).map(i => i.url).filter(u => MEDIA_HOST.test(u));
  if (!urls.length) throw new Error(`${label}: no image in ${JSON.stringify(result).slice(0, 200)}`);
  return Promise.all(urls.map(u => retry(async () => Buffer.from(await (await fetch(u)).arrayBuffer()))));
}

/** run async jobs FAL_CONCURRENCY at a time; print each failure; @returns {Promise<boolean>} true if all succeeded */
export async function falAll(jobs) {
  const results = [];
  for (let i = 0; i < jobs.length; i += FAL_CONCURRENCY) results.push(...await Promise.allSettled(jobs.slice(i, i + FAL_CONCURRENCY).map(j => j())));
  results.filter(r => r.status === 'rejected').forEach(r => console.error('FAILED', r.reason.message));
  return results.every(r => r.status === 'fulfilled');
}
