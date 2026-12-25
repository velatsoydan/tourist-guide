import { createHash } from 'node:crypto';
import type { Language, TranslateResponse } from '../../../shared/types.ts';
import { googleTranslateApiKey } from '../config.ts';
import type { TripStore } from '../db.ts';

function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

export async function translateTexts(
  store: TripStore,
  texts: string[],
  targetLang: Language,
  apiKey: string | null = googleTranslateApiKey(),
): Promise<TranslateResponse> {
  if (texts.length === 0) {
    return { translations: [], source: 'cache', cachedCount: 0, targetLang };
  }

  const results: (string | null)[] = new Array(texts.length).fill(null);
  const missingIndices: number[] = [];
  const hashes = texts.map(hashText);
  let cachedCount = 0;

  for (let i = 0; i < texts.length; i++) {
    const raw = texts[i]!;
    if (!raw.trim()) {
      results[i] = raw;
      cachedCount++;
      continue;
    }
    const cached = store.getCachedTranslation(hashes[i]!, targetLang);
    if (cached !== null) {
      results[i] = cached;
      cachedCount++;
    } else {
      missingIndices.push(i);
    }
  }

  if (missingIndices.length === 0) {
    return { translations: results as string[], source: 'cache', cachedCount, targetLang };
  }

  if (!apiKey) {
    for (const idx of missingIndices) results[idx] = texts[idx]!;
    return { translations: results as string[], source: 'fallback', cachedCount, targetLang };
  }

  try {
    const missingTexts = missingIndices.map((i) => texts[i]!);
    const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ q: missingTexts, target: targetLang, format: 'text' }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error(`Google Cloud Translation answered ${res.status}`);
      for (const idx of missingIndices) results[idx] = texts[idx]!;
      return { translations: results as string[], source: 'fallback', cachedCount, targetLang };
    }
    const data = (await res.json()) as { data?: { translations?: { translatedText?: string }[] } };
    const translatedList = data.data?.translations ?? [];
    for (let j = 0; j < missingIndices.length; j++) {
      const idx = missingIndices[j]!;
      const rawOut = translatedList[j]?.translatedText;
      const clean = typeof rawOut === 'string' && rawOut.length > 0 ? decodeHtmlEntities(rawOut) : texts[idx]!;
      results[idx] = clean;
      if (typeof rawOut === 'string' && rawOut.length > 0) {
        store.saveCachedTranslation(hashes[idx]!, targetLang, clean);
      }
    }
    return { translations: results as string[], source: 'google', cachedCount, targetLang };
  } catch (err) {
    console.error('Google Cloud Translation failed, using fallback:', (err as Error).message);
    for (const idx of missingIndices) results[idx] = texts[idx]!;
    return { translations: results as string[], source: 'fallback', cachedCount, targetLang };
  }
}
