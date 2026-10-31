import OpenAI from 'openai';
import { config, hasAI } from '../config.js';
import { countAiRequest } from './usage.js';

// The OpenAI SDK is used as a generic chat-completions client; config.ai decides
// which provider it talks to (Google Gemini by default).
let client;
const { ai } = config;
const MODELS = [ai.model, ...ai.fallbackModels.filter((m) => m !== ai.model)];

export function httpError(status, message, code) {
  return Object.assign(new Error(message), { status, code });
}

function getClient() {
  if (!hasAI()) throw httpError(503, `${ai.label} is not configured. Add ${ai.keyName} to server/.env.`, 'NO_AI');
  client ??= new OpenAI({ apiKey: ai.apiKey, baseURL: ai.baseURL, maxRetries: 1 });
  return client;
}

// Gemini 3 models think before answering; a low effort keeps scoring fast and within free-tier limits.
const extraParams = () => (ai.provider === 'gemini' ? { reasoning_effort: 'low' } : {});

const isOverloaded = (err) => err.status === 503 || /high demand|overloaded|UNAVAILABLE/i.test(err.message || '');

/** Run a request against each model in turn, moving on only when a model is overloaded. */
async function withFallback(request) {
  let lastError;
  for (const model of MODELS) {
    countAiRequest();
    try {
      return { result: await request(model), model };
    } catch (err) {
      lastError = err;
      if (!isOverloaded(err)) break;
      console.warn(`[ai] ${model} is overloaded, trying the next model`);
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
    return httpError(429, `${ai.label} rate limit reached (free tiers allow a limited number of requests per minute and per day). Wait a minute and try again.`, 'RATE_LIMIT');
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

/** Ask for JSON that must match `schema` (structured outputs). */
export async function structured({ name, schema, system, user, temperature = 0.2 }) {
  try {
    const { result: res } = await withFallback((model) =>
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
    const { model } = await withFallback((m) =>
      getClient().chat.completions.create({ model: m, messages: [{ role: 'user', content: 'Reply with OK.' }], ...extraParams() }),
    );
    return { ok: true, provider: ai.label, model };
  } catch (err) {
    throw friendly(err);
  }
}
