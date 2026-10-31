import OpenAI from 'openai';
import { config, hasAI } from '../config.js';
import { countAiRequest } from './usage.js';

// The OpenAI SDK is used as a generic chat-completions client; config.ai decides
// which provider it talks to (Google Gemini by default).
let client;
const { ai } = config;
const unique = (models) => [...new Set(models)];
// "quality" for writing (resumes, letters, advisor); "fast" for scoring.
const MODEL_CHAINS = {
  quality: unique([ai.model, ...ai.fallbackModels]),
  fast: ai.fastModels.length ? unique(ai.fastModels) : unique([ai.model, ...ai.fallbackModels]),
};

export function httpError(status, message, code) {
  return Object.assign(new Error(message), { status, code });
}

function getClient() {
  if (!hasAI()) throw httpError(503, `${ai.label} is not configured. Add ${ai.keyName} to server/.env.`, 'NO_AI');
  // No SDK retries: a retried 429 burns quota for nothing; withFallback switches model instead.
  client ??= new OpenAI({ apiKey: ai.apiKey, baseURL: ai.baseURL, maxRetries: 0 });
  return client;
}

// Gemini 3 models think before answering; a low effort keeps scoring fast and within free-tier limits.
const extraParams = () => (ai.provider === 'gemini' ? { reasoning_effort: 'low' } : {});

const isOverloaded = (err) => err.status === 503 || /high demand|overloaded|UNAVAILABLE/i.test(err.message || '');
const isBilling = (err) => /insufficient_quota|credit_balance|billing/i.test(`${err.message || ''} ${JSON.stringify(err.error || '')}`);
const isRateLimited = (err) => err.status === 429 && !isBilling(err);

// Models that hit their free quota are skipped until the quota could have refilled.
const exhaustedUntil = new Map(); // model -> epoch ms
const MINUTE_COOLDOWN_MS = 65_000;

/** Next midnight Pacific time, when Gemini free-tier daily quotas reset. */
export function nextQuotaReset(now = new Date()) {
  const tz = ai.quotaResetTimeZone || 'America/Los_Angeles';
  const offset = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(now).find((p) => p.type === 'timeZoneName').value;
  const hours = Number(offset.replace('GMT', '') || 0);
  const local = new Date(now.getTime() + hours * 3_600_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1) - hours * 3_600_000);
}

/** Run a request against each model in the chain, moving on when one is busy or out of quota. */
async function withFallback(request, speed = 'quality') {
  const chain = MODEL_CHAINS[speed] || MODEL_CHAINS.quality;
  const available = chain.filter((m) => !(exhaustedUntil.get(m) > Date.now()));
  let lastError = null;
  for (const model of available.length ? available : chain) {
    countAiRequest();
    try {
      return { result: await request(model), model };
    } catch (err) {
      lastError = err;
      if (isRateLimited(err)) {
        // Per-day limits mention "per day" / "PerDay"; otherwise assume a per-minute limit.
        const daily = /per ?day|PerDay|daily/i.test(`${err.message} ${JSON.stringify(err.error || '')}`);
        exhaustedUntil.set(model, daily ? nextQuotaReset().getTime() : Date.now() + MINUTE_COOLDOWN_MS);
        console.warn(`[ai] ${model} hit its ${daily ? 'daily' : 'per-minute'} free limit, trying the next model`);
        continue;
      }
      if (isOverloaded(err)) {
        console.warn(`[ai] ${model} is overloaded, trying the next model`);
        continue;
      }
      break;
    }
  }
  throw lastError;
}

// Turn provider errors into messages a user can act on.
function friendly(err) {
  if (err.code && !err.error) return err; // already one of our own errors
  const msg = `${err.message || ''} ${JSON.stringify(err.error || '')}`;
  if (err.status === 429 && /insufficient_quota|credit_balance|billing/i.test(msg)) {
    return httpError(402, `Your ${ai.label} account has no credits or quota left.`, 'NO_CREDITS');
  }
  if (err.status === 429) {
    const reset = nextQuotaReset().toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' });
    return httpError(
      429,
      `Every free ${ai.label} model has hit its limit. Per-minute limits clear within a minute; daily limits reset at ${reset} (your time).`,
      'RATE_LIMIT',
    );
  }
  if (isOverloaded(err)) {
    return httpError(503, `${ai.label} models are busy right now (high demand on Google's side). Try again in a few minutes.`, 'OVERLOADED');
  }
  if (err.status === 401 || err.status === 403 || /API[_ ]KEY[_ ]INVALID|api key not valid/i.test(msg)) {
    return httpError(401, `${ai.label} rejected the API key. Check ${ai.keyName} in server/.env.`, 'BAD_KEY');
  }
  if (err.status === 404) return httpError(502, `${ai.label} does not recognise the model "${ai.model}". Set a valid model in server/.env.`, 'BAD_MODEL');
  if (err.status) return httpError(502, `${ai.label} error: ${err.message}`, 'AI_ERROR');
  return err;
}

// Some providers wrap JSON in ```json fences even in JSON mode.
function parseJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(cleaned);
}

/** Ask for JSON that must match `schema` (structured outputs). speed: 'fast' for scoring, 'quality' for writing. */
export async function structured({ name, schema, system, user, temperature = 0.2, speed = 'quality' }) {
  try {
    const { result: res } = await withFallback(
      (model) =>
        getClient().chat.completions.create({
          model,
          temperature,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
          ...extraParams(),
        }),
      speed,
    );
    const message = res.choices[0].message;
    if (message.refusal) throw httpError(422, `The model declined: ${message.refusal}`, 'REFUSED');
    if (!message.content) throw httpError(502, `${ai.label} returned an empty response. Try again.`, 'AI_ERROR');
    return parseJson(message.content);
  } catch (err) {
    if (err instanceof SyntaxError) throw httpError(502, `${ai.label} returned malformed JSON. Try again.`, 'AI_ERROR');
    throw friendly(err);
  }
}

/** Stream a chat reply as plain text chunks. */
export async function* streamChat(messages, { temperature = 0.4 } = {}) {
  let stream;
  try {
    ({ result: stream } = await withFallback((model) =>
      getClient().chat.completions.create({ model, temperature, messages, stream: true, ...extraParams() }),
    ));
  } catch (err) {
    throw friendly(err);
  }
  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content;
    if (text) yield text;
  }
}

/** Smallest possible request, used by Settings to verify the key and model. */
export async function ping() {
  try {
    const { model } = await withFallback(
      (m) => getClient().chat.completions.create({ model: m, messages: [{ role: 'user', content: 'Reply with OK.' }], ...extraParams() }),
      'fast',
    );
    return { ok: true, provider: ai.label, model };
  } catch (err) {
    throw friendly(err);
  }
}
