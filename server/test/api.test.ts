import type { AddressInfo } from 'node:net';
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { RunEvent } from '../../shared/types.ts';
import { createApp } from '../src/app.ts';
import { providerConfig } from '../src/config.ts';
import { createTripStore } from '../src/db.ts';
import { createProvider } from '../src/llm/provider.ts';
import { translateTexts } from '../src/services/translateService.ts';
import { limits, req } from './fixtures.ts';

let server: Server;
let base = '';
beforeAll(async () => { server = createServer(createApp(null)); await new Promise<void>((r) => server.listen(0, r)); base = `http://localhost:${(server.address() as AddressInfo).port}/api`; });
afterAll(() => { server.close(); });
const post = (path: string, body: unknown) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('streams the agent steps and ends with a trip', async () => {
  const text = await (await post('/trips/run', { request: req, shot: 'few' })).text();
  const events = text.trim().split('\n').map((l) => JSON.parse(l) as RunEvent);
  expect(events[0]!.type).toBe('start');
  expect(events.at(-1)!.type).toBe('done');
  expect(events.filter((e) => e.type === 'step').length).toBeGreaterThan(6);
});

test('rejects bad input with a clear message', async () => {
  for (const bad of [{ startDate: '2027-02-30' }, { days: 9 }, { interests: [] }, { city: 'x' }, { currency: 'BTC' }]) {
    expect((await post('/trips/run', { request: { ...req, ...bad }, shot: 'few' })).status).toBe(400);
  }
  expect((await fetch(`${base}/nothing`)).status).toBe(404);
});

test('edits are checked and alternatives are offered', async () => {
  const body = { request: req, constraints: limits, order: [['hagia-sophia', 'cistern'], ['galata-tower']] };
  expect(((await (await post('/trips/check', body)).json()) as any).violations).toEqual([]);
  expect(((await (await post('/trips/check', { ...body, order: [['cistern'], ['cistern']] })).json()) as any).violations).toHaveLength(1);
  expect(((await (await post('/trips/alternatives', { ...body, placeId: 'cistern' })).json()) as any).length).toBeGreaterThan(0);
});

test('hosts are filtered by city, and AI features say when a key is needed', async () => {
  const hosts: any = await (await fetch(`${base}/hosts?city=izmir&startDate=2027-04-05&days=3&interests=food&languages=English`)).json();
  expect(hosts.length).toBeGreaterThan(0);
  expect(hosts.every((m: any) => m.host.city === 'izmir')).toBe(true);
  expect((await post('/landmarks/identify', { mediaType: 'image/png', base64: 'A'.repeat(200) })).status).toBe(409);
  expect((await post('/lab/score', { caseId: 'walking', method: 'few' })).status).toBe(409);
});

test('both API formats are sent correctly and the daily limit holds', async () => {
  const seen: any[] = [];
  const fake = createServer((q, s) => { let b = ''; q.on('data', (d) => (b += d)).on('end', () => { seen.push({ url: q.url, headers: q.headers, body: JSON.parse(b) }); s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ content: [{ type: 'text', text: 'A' }], choices: [{ message: { content: 'B' } }], usage: {} })); }); });
  await new Promise<void>((r) => fake.listen(0, r));
  const url = `http://localhost:${(fake.address() as AddressInfo).port}`;
  const image = { mediaType: 'image/png', base64: 'AAAA' };
  const claude = createProvider(providerConfig({ ANTHROPIC_API_KEY: 'k', LLM_BASE_URL: url })!, 1);
  const gemini = createProvider(providerConfig({ GEMINI_API_KEY: 'k', LLM_BASE_URL: url })!, 5);
  expect((await claude.chat({ system: 's', messages: [{ role: 'user', content: 'u' }], image })).text).toBe('A');
  expect((await gemini.chat({ system: 's', messages: [{ role: 'user', content: 'u' }], image })).text).toBe('B');
  await expect(claude.chat({ system: 's', messages: [] })).rejects.toThrow('daily limit');
  expect(seen[0]).toMatchObject({ url: '/messages', headers: { 'x-api-key': 'k' }, body: { system: 's' } });
  expect(seen[1]).toMatchObject({ url: '/chat/completions', headers: { authorization: 'Bearer k' }, body: { messages: [{ role: 'system' }, { role: 'user' }] } });
  fake.close();
});

test('trips persist in SQLite via GET, POST, and DELETE /api/trips', async () => {
  const text = await (await post('/trips/run', { request: req, shot: 'few' })).text();
  const doneEvent = text.trim().split('\n').map((l) => JSON.parse(l) as RunEvent).find((e) => e.type === 'done');
  expect(doneEvent?.type).toBe('done');
  const trip = (doneEvent as Extract<RunEvent, { type: 'done' }>).trip;

  const created = await post('/trips', trip);
  expect(created.status).toBe(201);

  const list = (await (await fetch(`${base}/trips`)).json()) as any[];
  expect(list.some((t) => t.id === trip.id)).toBe(true);

  const removed = await fetch(`${base}/trips/${trip.id}`, { method: 'DELETE' });
  expect(removed.status).toBe(200);
  expect(((await (await fetch(`${base}/trips`)).json()) as any[]).some((t) => t.id === trip.id)).toBe(false);
  expect((await fetch(`${base}/trips/${trip.id}`, { method: 'DELETE' })).status).toBe(404);
});

test('prompt compare returns raw JSON, StepLog, and timing in Rule-Based Fallback mode', async () => {
  const zero = (await (await post('/lab/compare', { note: 'We must see Topkapı Palace.', shot: 'zero' })).json()) as any;
  const few = (await (await post('/lab/compare', { note: 'We must see Topkapı Palace.', shot: 'few' })).json()) as any;
  expect(zero.mode).toBe('demo');
  expect(few.mode).toBe('demo');
  expect(zero.valid).toBe(true);
  expect(few.valid).toBe(true);
  expect(zero.output.mustInclude).toContain('topkapi');
  expect(zero.raw).toContain('topkapi');
  expect(zero.steps.length).toBeGreaterThanOrEqual(3);
  expect(few.system.length).toBeGreaterThan(zero.system.length);
  expect(typeof zero.ms).toBe('number');
});

test('health reports active places provider and photo proxy rejects unsafe refs', async () => {
  const health = (await (await fetch(`${base}/health`)).json()) as any;
  expect(['google', 'osm-wiki']).toContain(health.placesSource);
  expect((await fetch(`${base}/places/photo?ref=https://evil.example/a`)).status).toBe(404);
});

test('SQLite auth supports register, login, demo login, me, and preferences', async () => {
  const reg = await post('/auth/register', { name: 'Ada Lovelace', email: 'ada@example.com', password: 'Password123!' });
  expect(reg.status).toBe(201);
  const regData = (await reg.json()) as any;
  expect(regData.token).toBeTruthy();
  expect(regData.user.email).toBe('ada@example.com');

  const dup = await post('/auth/register', { name: 'Ada 2', email: 'ada@example.com', password: 'Password123!' });
  expect(dup.status).toBe(409);

  const badLogin = await post('/auth/login', { email: 'ada@example.com', password: 'wrong' });
  expect(badLogin.status).toBe(401);

  const goodLogin = await post('/auth/login', { email: 'ada@example.com', password: 'Password123!' });
  expect(goodLogin.status).toBe(200);
  const { token } = (await goodLogin.json()) as any;

  const me = await fetch(`${base}/auth/me`, { headers: { authorization: `Bearer ${token}` } });
  expect(me.status).toBe(200);
  expect(((await me.json()) as any).user.name).toBe('Ada Lovelace');

  const updated = await fetch(`${base}/auth/preferences`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ preferredCurrency: 'TRY', preferredLanguage: 'tr' }),
  });
  expect(updated.status).toBe(200);
  expect(((await updated.json()) as any).user).toMatchObject({ preferredCurrency: 'TRY', preferredLanguage: 'tr' });

  const demo = await post('/auth/demo', {});
  expect(demo.status).toBe(200);
  expect(((await demo.json()) as any).user.email).toBe('demo@touristguide.app');
});

test('favorites, checklists, rates, weather, and dashboard KPIs work end-to-end', async () => {
  const demo = (await (await post('/auth/demo', {})).json()) as any;
  const auth = { authorization: `Bearer ${demo.token}`, 'content-type': 'application/json' };

  const favRes = await fetch(`${base}/favorites`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ placeId: 'hagia-sophia', city: 'Istanbul', name: 'Hagia Sophia', category: 'Historic', photoUrl: null, lat: 41.0086, lng: 28.9802 }),
  });
  expect(favRes.status).toBe(201);
  const favs = (await (await fetch(`${base}/favorites`, { headers: auth })).json()) as any[];
  expect(favs.some((f) => f.placeId === 'hagia-sophia')).toBe(true);

  const putChecklist = await fetch(`${base}/trips/test-trip-1/checklist`, {
    method: 'PUT',
    headers: auth,
    body: JSON.stringify({ items: [{ id: 'umbrella', label: 'Umbrella', category: 'weather', checked: true }] }),
  });
  expect(putChecklist.status).toBe(200);
  const gotChecklist = (await (await fetch(`${base}/trips/test-trip-1/checklist`, { headers: auth })).json()) as any;
  expect(gotChecklist.items).toHaveLength(1);
  expect(gotChecklist.items[0].checked).toBe(true);

  const rates = (await (await fetch(`${base}/rates`)).json()) as any;
  expect(rates.rates.EUR).toBe(1);
  expect(rates.rates.TRY).toBeGreaterThan(0);

  const weather = (await (await fetch(`${base}/weather?lat=41.01&lng=28.98&days=2`)).json()) as any;
  expect(Array.isArray(weather.daily)).toBe(true);

  const dash = (await (await fetch(`${base}/dashboard`, { headers: auth })).json()) as any;
  expect(dash.stats.favoritesCount).toBeGreaterThanOrEqual(1);
  expect(dash.destinations.length).toBeGreaterThanOrEqual(6);

  const delFav = await fetch(`${base}/favorites/hagia-sophia`, { method: 'DELETE', headers: auth });
  expect(delFav.status).toBe(200);
});

test('POST /api/translate falls back safely without a key and caches Google translations in SQLite', async () => {
  const health = (await (await fetch(`${base}/health`)).json()) as any;
  expect(['google', 'local']).toContain(health.translationSource);

  const fallbackRes = await post('/translate', { texts: ['Hello Istanbul', 'Blue Mosque'], targetLang: 'tr' });
  expect(fallbackRes.status).toBe(200);
  const fallbackJson = (await fallbackRes.json()) as any;
  expect(fallbackJson.source).toBe('fallback');
  expect(fallbackJson.translations).toEqual(['Hello Istanbul', 'Blue Mosque']);

  const store = createTripStore(':memory:');
  let apiCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: any) => {
    if (String(input).includes('translation.googleapis.com')) {
      apiCalls++;
      return new Response(JSON.stringify({
        data: { translations: [{ translatedText: 'Merhaba İstanbul' }, { translatedText: 'Sultanahmet &amp; Camii' }] },
      }));
    }
    return originalFetch(input);
  }) as typeof fetch;

  try {
    const first = await translateTexts(store, ['Hello Istanbul', 'Blue Mosque'], 'tr', 'fake-google-key');
    expect(first.source).toBe('google');
    expect(first.translations).toEqual(['Merhaba İstanbul', 'Sultanahmet & Camii']);
    expect(apiCalls).toBe(1);

    const second = await translateTexts(store, ['Hello Istanbul', 'Blue Mosque'], 'tr', 'fake-google-key');
    expect(second.source).toBe('cache');
    expect(second.cachedCount).toBe(2);
    expect(second.translations).toEqual(['Merhaba İstanbul', 'Sultanahmet & Camii']);
    expect(apiCalls).toBe(1);
  } finally {
    globalThis.fetch = originalFetch;
    store.close();
  }
});
