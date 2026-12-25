import { CURRENCY_RATES, type ExchangeRatesResponse, type ExploreDestination, type WeatherCondition, type WeatherDay, type WeatherResponse } from '../../../shared/types.ts';

const USER_AGENT = 'TouristGuideWeb/1.0 (https://github.com/tourist-guide-web)';

const weatherCache = new Map<string, { at: number; data: WeatherResponse }>();
const WEATHER_TTL_MS = 30 * 60 * 1000;

let ratesCache: { at: number; data: ExchangeRatesResponse } | null = null;
const RATES_TTL_MS = 60 * 60 * 1000;

let destinationsCache: { at: number; data: ExploreDestination[] } | null = null;
let editorialPhotosCache: { at: number; heroPhotoUrl: string | null; storyPhotoUrl: string | null } | null = null;
const DEST_TTL_MS = 6 * 60 * 60 * 1000;

function mapWmoCode(code: number): WeatherCondition {
  if (code === 0) return 'clear';
  if (code <= 2) return 'partly-cloudy';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return 'snow';
  if (code >= 95) return 'storm';
  return 'partly-cloudy';
}

export async function fetchWeather(lat: number, lng: number, days = 5): Promise<WeatherResponse> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)},${days}`;
  const hit = weatherCache.get(key);
  if (hit && Date.now() - hit.at < WEATHER_TTL_MS) return hit.data;

  if (process.env.VITEST) {
    return { source: 'unavailable', daily: [] };
  }

  try {
    const forecastDays = Math.max(1, Math.min(14, days + 2));
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=${forecastDays}`;
    const res = await fetch(url, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(7_000) });
    if (!res.ok) return { source: 'unavailable', daily: [] };
    const json = (await res.json()) as any;
    const dates: string[] = json.daily?.time ?? [];
    const maxT: number[] = json.daily?.temperature_2m_max ?? [];
    const minT: number[] = json.daily?.temperature_2m_min ?? [];
    const precip: number[] = json.daily?.precipitation_probability_max ?? [];
    const codes: number[] = json.daily?.weather_code ?? [];

    const daily: WeatherDay[] = dates.map((date, i) => ({
      date,
      tempMax: Math.round(maxT[i] ?? 20),
      tempMin: Math.round(minT[i] ?? 12),
      precipProb: Math.round(precip[i] ?? 0),
      condition: mapWmoCode(codes[i] ?? 1),
      code: codes[i] ?? 1,
    }));

    const result: WeatherResponse = { source: 'open-meteo', daily };
    weatherCache.set(key, { at: Date.now(), data: result });
    return result;
  } catch {
    return { source: 'unavailable', daily: [] };
  }
}

export async function fetchExchangeRates(): Promise<ExchangeRatesResponse> {
  if (ratesCache && Date.now() - ratesCache.at < RATES_TTL_MS) return ratesCache.data;

  const fallback: ExchangeRatesResponse = {
    base: 'EUR',
    rates: { ...CURRENCY_RATES },
    live: false,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  if (process.env.VITEST) return fallback;

  try {
    const res = await fetch('https://api.frankfurter.app/latest?from=EUR&to=TRY,USD', {
      headers: { 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return fallback;
    const json = (await res.json()) as { date?: string; rates?: { TRY?: number; USD?: number } };
    const tryRate = Number(json.rates?.TRY);
    const usdRate = Number(json.rates?.USD);
    if (!tryRate || !usdRate) return fallback;

    const liveData: ExchangeRatesResponse = {
      base: 'EUR',
      rates: { EUR: 1, TRY: Math.round(tryRate * 100) / 100, USD: Math.round(usdRate * 100) / 100 },
      live: true,
      updatedAt: json.date ?? new Date().toISOString().slice(0, 10),
    };
    ratesCache = { at: Date.now(), data: liveData };
    return liveData;
  } catch {
    return fallback;
  }
}

const BASE_DESTINATIONS: (Omit<ExploreDestination, 'photoUrl'> & { wikiTitle: string })[] = [
  { city: 'Istanbul', country: 'Türkiye', tagline: 'Bosphorus, Ottoman palaces & bazaars', suggestedDays: 3, suggestedBudgetEur: 120, wikiTitle: 'Hagia Sophia' },
  { city: 'Rome', country: 'Italy', tagline: 'Ancient forums, fountains & trattorias', suggestedDays: 3, suggestedBudgetEur: 150, wikiTitle: 'Colosseum' },
  { city: 'Tokyo', country: 'Japan', tagline: 'Shrines, skyline views & street food', suggestedDays: 4, suggestedBudgetEur: 180, wikiTitle: 'Sensō-ji' },
  { city: 'Cappadocia', country: 'Türkiye', tagline: 'Rock valleys, cave churches & sunrise', suggestedDays: 2, suggestedBudgetEur: 90, wikiTitle: 'Göreme' },
  { city: 'Barcelona', country: 'Spain', tagline: 'Gaudí architecture, markets & seafront', suggestedDays: 3, suggestedBudgetEur: 140, wikiTitle: 'Sagrada Família' },
  { city: 'Şanlıurfa', country: 'Türkiye', tagline: 'Göbekli Tepe, Harran & ancient heritage', suggestedDays: 2, suggestedBudgetEur: 70, wikiTitle: 'Göbekli Tepe' },
];

export async function fetchExploreDestinations(): Promise<ExploreDestination[]> {
  if (destinationsCache && Date.now() - destinationsCache.at < DEST_TTL_MS) return destinationsCache.data;
  if (process.env.VITEST) {
    return BASE_DESTINATIONS.map(({ wikiTitle: _, ...rest }) => ({ ...rest, photoUrl: null }));
  }

  try {
    const qs = new URLSearchParams({
      action: 'query',
      titles: BASE_DESTINATIONS.map((d) => d.wikiTitle).join('|'),
      prop: 'pageimages',
      piprop: 'thumbnail',
      pithumbsize: '800',
      redirects: '1',
      format: 'json',
    });
    const res = await fetch(`https://en.wikipedia.org/w/api.php?${qs}`, {
      headers: { 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(7_000),
    });
    if (!res.ok) return BASE_DESTINATIONS.map(({ wikiTitle: _, ...rest }) => ({ ...rest, photoUrl: null }));
    const data = (await res.json()) as any;
    const redir = new Map<string, string>();
    for (const r of data.query?.redirects ?? []) redir.set(r.from, r.to);
    const norm = new Map<string, string>();
    for (const n of data.query?.normalized ?? []) norm.set(n.from, n.to);
    const thumbs = new Map<string, string>();
    for (const page of Object.values(data.query?.pages ?? {}) as any[]) {
      if (page.title && page.thumbnail?.source) thumbs.set(page.title, page.thumbnail.source);
    }

    const list: ExploreDestination[] = BASE_DESTINATIONS.map(({ wikiTitle, ...rest }) => {
      const s1 = norm.get(wikiTitle) ?? wikiTitle;
      const s2 = redir.get(s1) ?? s1;
      return { ...rest, photoUrl: thumbs.get(s2) ?? thumbs.get(s1) ?? null };
    });
    destinationsCache = { at: Date.now(), data: list };
    return list;
  } catch {
    return BASE_DESTINATIONS.map(({ wikiTitle: _, ...rest }) => ({ ...rest, photoUrl: null }));
  }
}

export async function fetchEditorialPhotos(): Promise<{ heroPhotoUrl: string | null; storyPhotoUrl: string | null }> {
  if (editorialPhotosCache && Date.now() - editorialPhotosCache.at < DEST_TTL_MS) {
    return { heroPhotoUrl: editorialPhotosCache.heroPhotoUrl, storyPhotoUrl: editorialPhotosCache.storyPhotoUrl };
  }
  if (process.env.VITEST) return { heroPhotoUrl: null, storyPhotoUrl: null };

  try {
    const qs = new URLSearchParams({
      action: 'query',
      titles: 'Grand Canal (Venice)|Amalfi Coast|Galata Bridge',
      prop: 'pageimages',
      piprop: 'thumbnail',
      pithumbsize: '1600',
      redirects: '1',
      format: 'json',
    });
    const res = await fetch(`https://en.wikipedia.org/w/api.php?${qs}`, {
      headers: { 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(7_000),
    });
    if (!res.ok) return { heroPhotoUrl: null, storyPhotoUrl: null };
    const data = (await res.json()) as any;
    const thumbs = new Map<string, string>();
    for (const page of Object.values(data.query?.pages ?? {}) as any[]) {
      if (page.title && page.thumbnail?.source) thumbs.set(page.title, page.thumbnail.source);
    }
    const heroPhotoUrl = thumbs.get('Grand Canal (Venice)') ?? thumbs.get('Galata Bridge') ?? null;
    const storyPhotoUrl = thumbs.get('Amalfi Coast') ?? thumbs.get('Galata Bridge') ?? null;
    editorialPhotosCache = { at: Date.now(), heroPhotoUrl, storyPhotoUrl };
    return { heroPhotoUrl, storyPhotoUrl };
  } catch {
    return { heroPhotoUrl: null, storyPhotoUrl: null };
  }
}
