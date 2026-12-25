import { convertFromEur, type Constraints, type DayPlan, type Interest, type Stop, type TripRequest } from '../../../shared/types.ts';
import { placeById, placesOf, sameCity, type Place } from '../data/places.ts';
import { checkPlan } from './checkPlan.ts';
import { costOf, nextStop, schedule, scheduleDay } from './schedule.ts';
import { addDays, clock, tripDates, WEEKDAYS, weekday } from './time.ts';

export function priority(place: Place, req: TripRequest, c: Constraints): number {
  const shared = place.interests.filter((i) => req.interests.includes(i)).length;
  return (c.mustInclude.includes(place.id) ? 20 : 0) + (shared ? 2 + (shared - 1) * 0.5 : 0) + place.popularity * 0.3;
}

export interface SearchArgs { interest: Interest | null; maxCost: number | null }
export function searchPlaces(req: TripRequest, c: Constraints, args: SearchArgs) {
  const currency = req.currency ?? 'EUR';
  return placesOf(req.city)
    .filter((x) => !c.avoid.includes(x.id) && (!args.interest || x.interests.includes(args.interest)) && (args.maxCost == null || convertFromEur(x.cost, currency) <= args.maxCost))
    .sort((a, b) => priority(b, req, c) - priority(a, req, c))
    .slice(0, 14)
    .map((x) => ({
      id: x.id, name: x.name, interests: x.interests, cost: convertFromEur(x.cost, currency), minutes: x.duration, hours: `${clock(x.open)}-${clock(x.close)}`,
      closed: x.closedDays.map((d) => WEEKDAYS[d]), lat: x.lat, lng: x.lng,
    }));
}

export function draftPlan(req: TripRequest, c: Constraints, options: { keep?: string[][]; maxTotal?: number; prefer?: Interest[] } = {}): string[][] {
  const currency = req.currency ?? 'EUR';
  const maxTotal = options.maxTotal ?? Infinity;
  const order = Array.from({ length: req.days }, (_, d) => [...(options.keep?.[d] ?? [])]);
  const used = new Set(order.flat());
  const pool = new Set(placesOf(req.city).filter((x) => !used.has(x.id) && !c.avoid.includes(x.id)));
  const covered = new Set(order.flat().flatMap((id) => placeById.get(id)?.interests ?? []));
  let spent = costOf(schedule(req.startDate, order, c, currency), currency);

  tripDates(req.startDate, req.days).forEach((date, d) => {
    const ids = order[d]!;
    const usable = [...pool].filter((x) => convertFromEur(x.cost, currency) <= maxTotal - spent && x.interests.some((i) => req.interests.includes(i) || x.popularity > 3)).length;
    const limit = Math.min(c.maxStops, Math.max(1, Math.ceil((usable + ids.length) / (req.days - d))));
    while (ids.length < limit) {
      const prev: Stop | undefined = schedule(req.startDate, [ids], c, currency)[0]!.stops.at(-1);
      let best: { place: Place; value: number } | null = null;
      for (const place of pool) {
        const placeCost = convertFromEur(place.cost, currency);
        if (place.closedDays.includes(weekday(date)) || spent + placeCost > maxTotal) continue;
        const stop = nextStop(place, prev, c, currency);
        if (stop.leave > Math.min(place.close, c.dayEnd)) continue;
        const wait = prev ? stop.arrive - prev.leave - stop.leg!.minutes : 0;
        const fresh = place.interests.some((i) => req.interests.includes(i) && !covered.has(i)) ? 1 : 0;
        const wanted = place.interests.some((i) => options.prefer?.includes(i)) ? 2 : 0;
        const foodAgain = prev?.interests[0] === 'food' && place.interests[0] === 'food' ? 2 : 0;
        const value = priority(place, req, c) + fresh + wanted - (stop.leg?.minutes ?? 0) / 12 - wait / 30 - foodAgain;
        if (!best || value > best.value) best = { place, value };
      }
      if (!best) break;
      ids.push(best.place.id);
      spent += convertFromEur(best.place.cost, currency);
      pool.delete(best.place);
      best.place.interests.forEach((i) => covered.add(i));
    }
  });
  return order;
}

const travelMinutes = (days: DayPlan[]) => days.flatMap((d) => d.stops).reduce((n, s) => n + (s.leg?.minutes ?? 0), 0);
const permutations = <T,>(a: T[]): T[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));

export function shortenRoute(req: TripRequest, c: Constraints, order: string[][]): { order: string[][]; saved: number } {
  const currency = req.currency ?? 'EUR';
  let saved = 0;
  const next = order.map((ids, d) => {
    if (ids.length < 3 || ids.length > 6) return ids;
    const date = addDays(req.startDate, d);
    const rate = (o: string[]) => {
      const day = scheduleDay(date, o, c, currency);
      return { o, minutes: travelMinutes([day]), end: day.stops.at(-1)!.leave, broken: checkPlan([day], { ...req, budget: Infinity }, c).length };
    };
    const now = rate(ids);
    const best = permutations(ids).map(rate).filter((x) => x.broken <= now.broken && x.end <= now.end + 30).sort((a, b) => a.minutes - b.minutes || a.end - b.end)[0] ?? now;
    if (best.minutes >= now.minutes) return ids;
    saved += now.minutes - best.minutes;
    return best.o;
  });
  return { order: next, saved };
}

export interface Swap { remove: string; add: string | null; reason: string }

export function possibleSwaps(req: TripRequest, c: Constraints, order: string[][], remove: string) {
  const currency = req.currency ?? 'EUR';
  const used = new Set(order.flat());
  const old = placeById.get(remove);
  if (!old) return [];
  const others = checkPlan(schedule(req.startDate, order, c, currency), req, c).filter((v) => v.rule !== 'budget').length;
  return placesOf(req.city)
    .filter((x) => !used.has(x.id) && !c.avoid.includes(x.id))
    .map((place) => {
      const next = applySwaps(order, [{ remove, add: place.id, reason: '' }]);
      const days = schedule(req.startDate, next, c, currency);
      return { place, days, total: costOf(days, currency), broken: checkPlan(days, req, c).filter((v) => v.rule !== 'budget').length };
    })
    .filter((x) => x.broken <= others)
    .sort((a, b) => priority(b.place, req, c) - travelMinutes(b.days) / 12 - (priority(a.place, req, c) - travelMinutes(a.days) / 12));
}

export function applySwaps(order: string[][], swaps: Swap[]): string[][] {
  return swaps.reduce((o, s) => o.map((ids) => ids.flatMap((id) => (id !== s.remove ? [id] : s.add ? [s.add] : []))), order);
}

export function cheaperPlan(req: TripRequest, c: Constraints, start: string[][]): Swap[] {
  const currency = req.currency ?? 'EUR';
  const swaps: Swap[] = [];
  let order = start;
  while (costOf(schedule(req.startDate, order, c, currency), currency) > req.budget && swaps.length < 20) {
    let best: { swap: Swap; value: number } | null = null;
    for (const id of order.flat()) {
      const old = placeById.get(id)!;
      const oldCost = convertFromEur(old.cost, currency);
      if (!oldCost) continue;
      const cheaper = possibleSwaps(req, c, order, id).find((x) => convertFromEur(x.place.cost, currency) < oldCost * 0.6);
      const newCost = cheaper ? convertFromEur(cheaper.place.cost, currency) : 0;
      const saved = oldCost - newCost;
      const loss = priority(old, req, c) - (cheaper ? priority(cheaper.place, req, c) : -1);
      const value = (loss + 0.5) / saved;
      const reason = cheaper ? `Saves ${saved} ${currency} and keeps a stop at that time.` : `Saves ${saved} ${currency}. No cheaper place fits here.`;
      if (!best || value < best.value) best = { swap: { remove: id, add: cheaper?.place.id ?? null, reason }, value };
    }
    if (!best) break;
    swaps.push(best.swap);
    order = applySwaps(order, [best.swap]);
  }
  return swaps;
}

export function repairPlan(req: TripRequest, c: Constraints, start: string[][]): { days: DayPlan[]; removed: string[] } {
  const currency = req.currency ?? 'EUR';
  const order = start.map((ids) => ids.filter((id) => { const p = placeById.get(id); return p && sameCity(p.city, req.city); }));
  const removed: string[] = [];
  for (;;) {
    const days = schedule(req.startDate, order, c, currency);
    const problems = checkPlan(days, req, c);
    if (!problems.length) return { days, removed };
    const worst = [...new Set(problems.flatMap((v) => v.placeIds))].sort((a, b) => priority(placeById.get(a)!, req, c) - priority(placeById.get(b)!, req, c))[0]!;
    const day = order.findLast((ids) => ids.includes(worst))!;
    day.splice(day.lastIndexOf(worst), 1);
    removed.push(placeById.get(worst)!.name);
  }
}
