import { describe, expect, test } from 'vitest';
import type { Constraints, TripRequest } from '../../shared/types.ts';
import { HOSTS } from '../src/data/hosts.ts';
import { LANDMARKS } from '../src/data/landmarks.ts';
import { PLACES } from '../src/data/places.ts';
import { checkPlan } from '../src/tools/checkPlan.ts';
import { matchHost, matchHosts } from '../src/tools/matching.ts';
import { applySwaps, cheaperPlan, possibleSwaps, repairPlan, shortenRoute } from '../src/tools/planning.ts';
import { costOf, schedule } from '../src/tools/schedule.ts';
import { limits, req } from './fixtures.ts';

const rules = (order: string[][], r: Partial<TripRequest> = {}, c: Partial<Constraints> = {}) => {
  const l = { ...limits, ...c };
  return checkPlan(schedule(req.startDate, order, l), { ...req, budget: 1000, ...r }, l).map((v) => v.rule);
};

test('data is complete', () => {
  expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
  for (const p of PLACES) {
    expect(p.open + p.duration, p.id).toBeLessThanOrEqual(p.close);
    expect(p.duration, p.id).toBeGreaterThanOrEqual(20);
    expect(p.cost, p.id).toBeGreaterThanOrEqual(0);
    if (p.city === 'istanbul') {
      expect(p.lat, p.id).toBeGreaterThan(40.9);
      expect(p.lat, p.id).toBeLessThan(41.2);
      expect(p.lng, p.id).toBeGreaterThan(28.8);
      expect(p.lng, p.id).toBeLessThan(29.2);
    } else {
      expect(p.lat, p.id).toBeGreaterThan(37.8);
      expect(p.lat, p.id).toBeLessThan(38.6);
      expect(p.lng, p.id).toBeGreaterThan(27.0);
      expect(p.lng, p.id).toBeLessThan(27.5);
    }
  }
  expect(LANDMARKS).toHaveLength(6);
});

describe('checkPlan', () => {
  test('accepts a valid day', () => expect(rules([['hagia-sophia', 'blue-mosque', 'cistern']])).toEqual([]));
  test('closed day', () => expect(rules([[], ['topkapi']])).toEqual(['closed-day']));
  test('duplicate', () => expect(rules([['gulhane'], ['gulhane']])).toEqual(['duplicate']));
  test('budget', () => expect(rules([['topkapi']], { budget: 10 })).toEqual(['budget']));
  test('other city', () => expect(rules([['agora']])).toEqual(['unknown-place']));
  test('avoided place', () => expect(rules([['gulhane']], {}, { avoid: ['gulhane'] })).toEqual(['avoided']));
  test('too many stops', () => expect(rules([['gulhane', 'blue-mosque']], {}, { maxStops: 1 })).toEqual(['too-many-stops']));
  test('opening hours and end of day', () => expect(rules([['topkapi']], {}, { dayStart: 17 * 60, dayEnd: 19 * 60 })).toEqual(['opening-hours', 'day-end']));
  test('travel time and prices are not taken from the plan', () => {
    const days = schedule(req.startDate, [['hagia-sophia', 'camlica']], limits);
    days[0]!.stops[1]!.arrive = days[0]!.stops[0]!.leave;
    days[0]!.stops[0]!.cost = 0;
    expect(checkPlan(days, { ...req, budget: 5 }, limits).map((v) => v.rule)).toEqual(['travel-time', 'budget']);
  });
});

test('a short walking limit changes walks to public transport', () => {
  const leg = (max: number) => schedule(req.startDate, [['hagia-sophia', 'suleymaniye']], { ...limits, maxWalkMinutes: max })[0]!.stops[1]!.leg!.mode;
  expect([leg(40), leg(10)]).toEqual(['walk', 'transit']);
});

test('optimizer reaches the budget and repair keeps required places', () => {
  const order = [['topkapi', 'hagia-sophia'], ['galata-tower', 'dolmabahce']];
  const swaps = cheaperPlan({ ...req, budget: 60 }, limits, order);
  expect(costOf(schedule(req.startDate, applySwaps(order, swaps), limits))).toBeLessThanOrEqual(60);
  const fixed = repairPlan({ ...req, budget: 40 }, { ...limits, mustInclude: ['topkapi'] }, order);
  expect(fixed.days.flatMap((d) => d.stops.map((s) => s.placeId))).toEqual(['topkapi']);
});

test('route order is improved without breaking rules', () => {
  const r = shortenRoute(req, limits, [['hagia-sophia', 'galata-tower', 'blue-mosque', 'karakoy']]);
  expect(r.saved).toBeGreaterThan(20);
  expect([...r.order[0]!].sort()).toEqual(['blue-mosque', 'galata-tower', 'hagia-sophia', 'karakoy']);
  expect(checkPlan(schedule(req.startDate, r.order, limits), req, limits)).toEqual([]);
});

test('replacements keep the rules', () => {
  const options = possibleSwaps(req, limits, [['hagia-sophia', 'cistern']], 'cistern');
  expect(options.length).toBeGreaterThan(3);
  expect(options.some((o) => o.place.id === 'hagia-sophia')).toBe(false);
});

test('match score follows the formula of the report', () => {
  const host = { ...HOSTS[0]!, interests: ['history', 'art', 'views', 'food'] as any, languages: ['English'], freeDays: [1, 2] };
  const m = matchHost({ interests: ['history', 'art', 'views', 'nature', 'shopping'], languages: ['English'], startDate: '2027-04-05', days: 4 }, host);
  expect(m.total).toBe(0.65);
  const all = matchHosts({ interests: ['food'], languages: ['English'], startDate: '2027-04-05', days: 3 }, HOSTS).map((x) => x.total);
  expect(all).toEqual([...all].sort((a, b) => b - a));
});

test('supports TRY and USD currency budget checks and optimization', () => {
  const tryReq: TripRequest = { ...req, currency: 'TRY', budget: 1500 };
  const days = schedule(tryReq.startDate, [['topkapi', 'hagia-sophia']], limits, 'TRY');
  expect(costOf(days, 'TRY')).toBe((40 + 25) * 38);
  expect(checkPlan(days, tryReq, limits).map((v) => v.rule)).toContain('budget');
  const swaps = cheaperPlan(tryReq, limits, [['topkapi', 'hagia-sophia']]);
  expect(costOf(schedule(tryReq.startDate, applySwaps([['topkapi', 'hagia-sophia']], swaps), limits, 'TRY'), 'TRY')).toBeLessThanOrEqual(1500);
});
