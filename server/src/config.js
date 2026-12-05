import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

const list = (value, fallback) =>
  (value || fallback)
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

// AI providers that speak the OpenAI chat-completions protocol.
// Gemini is reached through Google's OpenAI-compatible endpoint.
const AI_PROVIDERS = {
  gemini: {
    label: 'Google Gemini',
    apiKey: process.env.GEMINI_API_KEY || '',
    keyName: 'GEMINI_API_KEY',
    model: process.env.GEMINI_MODEL || 'gemini-3.6-flash',
    // Tried in order when a model is overloaded (503) or out of free quota (429).
    // Free-tier limits are tracked per model, so moving on pools their allowances.
    fallbackModels: list(process.env.GEMINI_FALLBACK_MODELS, 'gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite'),
    // Scoring is simple classification: Lite models first, they're faster and cheaper on quota.
    fastModels: list(process.env.GEMINI_FAST_MODELS, 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.6-flash,gemini-3.5-flash'),
    // Free tier daily quotas reset at midnight Pacific time.
    quotaResetTimeZone: 'America/Los_Angeles',
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
  },
  openai: {
    label: 'OpenAI',
    apiKey: process.env.OPENAI_API_KEY || '',
    keyName: 'OPENAI_API_KEY',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    fallbackModels: [],
    fastModels: [],
    baseURL: undefined,
  },
};

const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
if (!AI_PROVIDERS[provider]) throw new Error(`Unknown AI_PROVIDER "${provider}". Use one of: ${Object.keys(AI_PROVIDERS).join(', ')}`);

export const config = {
  port: Number(process.env.PORT) || 4000,
  ai: {
    provider,
    ...AI_PROVIDERS[provider],
    // Only for local testing against a mock server.
    baseURL: process.env.AI_BASE_URL || AI_PROVIDERS[provider].baseURL,
  },
  rapidApiKey: process.env.RAPIDAPI_KEY || '',
  // JSearch straight from its maker, OpenWeb Ninja (app.openwebninja.com). Used instead of RapidAPI when set.
  openWebNinjaKey: process.env.OPENWEBNINJA_API_KEY || '',
  dataDir: path.resolve(here, '..', 'data'),
};

export const hasAI = () => config.ai.apiKey.trim().length > 0;
export const hasJobSearch = () => config.openWebNinjaKey.length > 0 || config.rapidApiKey.length > 0;
