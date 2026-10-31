import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// AI providers that speak the OpenAI chat-completions protocol.
// Gemini is reached through Google's OpenAI-compatible endpoint.
const AI_PROVIDERS = {
  gemini: {
    label: 'Google Gemini',
    apiKey: process.env.GEMINI_API_KEY || '',
    keyName: 'GEMINI_API_KEY',
    model: process.env.GEMINI_MODEL || 'gemini-3.6-flash',
    // Tried in order when the main model is overloaded (HTTP 503 "high demand").
    fallbackModels: (process.env.GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash,gemini-3.5-flash-lite').split(',').map((m) => m.trim()).filter(Boolean),
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
  },
  openai: {
    label: 'OpenAI',
    apiKey: process.env.OPENAI_API_KEY || '',
    keyName: 'OPENAI_API_KEY',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    fallbackModels: [],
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
  dataDir: path.resolve(here, '..', 'data'),
};

export const hasAI = () => config.ai.apiKey.trim().length > 0;
export const hasJobSearch = () => config.rapidApiKey.length > 0;
