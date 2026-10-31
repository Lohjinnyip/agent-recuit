import OpenAI from 'openai';
import { config, hasOpenAI } from '../config.js';

let client;

export function httpError(status, message, code) {
  return Object.assign(new Error(message), { status, code });
}

function getClient() {
  if (!hasOpenAI()) throw httpError(503, 'OpenAI is not configured. Add OPENAI_API_KEY to server/.env.', 'NO_OPENAI');
  client ??= new OpenAI({ apiKey: config.openaiApiKey, baseURL: config.openaiBaseUrl });
  return client;
}

// Turn OpenAI SDK errors into messages a user can act on.
function friendly(err) {
  if (err.status === 429 && (err.code === 'insufficient_quota' || err.code === 'credit_balance_exhausted' || err.type === 'insufficient_quota')) {
    return httpError(402, 'Your OpenAI account has no credits. Add credits at platform.openai.com/settings/organization/billing, then try again.', 'NO_CREDITS');
  }
  if (err.status === 429) return httpError(429, 'OpenAI rate limit reached. Wait a moment and try again.', 'RATE_LIMIT');
  if (err.status === 401) return httpError(401, 'OpenAI rejected the API key. Check OPENAI_API_KEY in server/.env.', 'BAD_KEY');
  if (err.status) return httpError(502, `OpenAI error: ${err.message}`, 'OPENAI_ERROR');
  return err;
}

/** Ask for JSON that must match `schema` (OpenAI strict structured outputs). */
export async function structured({ name, schema, system, user, temperature = 0.2 }) {
  try {
    const res = await getClient().chat.completions.create({
      model: config.openaiModel,
      temperature,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
    });
    const message = res.choices[0].message;
    if (message.refusal) throw httpError(422, `The model declined: ${message.refusal}`, 'REFUSED');
    return JSON.parse(message.content);
  } catch (err) {
    throw friendly(err);
  }
}

/** Stream a chat reply as plain text chunks. */
export async function* streamChat(messages, { temperature = 0.4 } = {}) {
  let stream;
  try {
    stream = await getClient().chat.completions.create({ model: config.openaiModel, temperature, messages, stream: true });
  } catch (err) {
    throw friendly(err);
  }
  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content;
    if (text) yield text;
  }
}

/** Cheapest possible request, used by Settings to verify key + billing. */
export async function ping() {
  try {
    await getClient().chat.completions.create({ model: config.openaiModel, max_tokens: 1, messages: [{ role: 'user', content: 'ping' }] });
    return { ok: true, model: config.openaiModel };
  } catch (err) {
    throw friendly(err);
  }
}
