import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile) && !process.env.VITEST) process.loadEnvFile(envFile);

export interface ProviderConfig { name: string; format: 'anthropic' | 'openai'; baseUrl: string; model: string; key: string }

export function providerConfig(env: NodeJS.ProcessEnv = process.env): ProviderConfig | null {
  const known = [
    { name: 'Google Gemini', format: 'openai', key: env.GEMINI_API_KEY, baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
    { name: 'Anthropic Claude', format: 'anthropic', key: env.ANTHROPIC_API_KEY, baseUrl: 'https://api.anthropic.com/v1', model: 'claude-haiku-4-5' },
    { name: 'OpenAI-compatible', format: 'openai', key: env.OPENAI_API_KEY, baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  ] as const;
  const found = known.find((k) => k.key?.trim());
  if (!found) return null;
  const model = env.LLM_MODEL?.trim() || found.model;
  return { name: found.name, format: found.format, key: found.key!.trim(), model, baseUrl: (env.LLM_BASE_URL?.trim() || found.baseUrl).replace(/\/$/, '') };
}

export const PORT = Number(process.env.PORT ?? 4000);
export const DAILY_MODEL_CALLS = Number(process.env.DAILY_MODEL_CALLS ?? 300);
export const DB_PATH = process.env.DB_PATH?.trim() || fileURLToPath(new URL('../data/trips.sqlite', import.meta.url));

export function googleMapsApiKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const key = (env.GOOGLE_MAPS_API_KEY || env.GOOGLE_PLACES_API_KEY || '').trim();
  return key || null;
}

export function googleTranslateApiKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const key = (env.GOOGLE_TRANSLATE_API_KEY || env.GOOGLE_CLOUD_API_KEY || env.GOOGLE_MAPS_API_KEY || '').trim();
  return key || null;
}
