import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const config = {
  port: Number(process.env.PORT) || 4000,
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  rapidApiKey: process.env.RAPIDAPI_KEY || '',
  openaiBaseUrl: process.env.OPENAI_BASE_URL || undefined, // only for local testing against a mock
  dataDir: path.resolve(here, '..', 'data'),
};

export const hasOpenAI = () => config.openaiApiKey.startsWith('sk-');
export const hasJobSearch = () => config.rapidApiKey.length > 0;
