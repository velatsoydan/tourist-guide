import { convertFromEur, type Constraints, type Currency, type DayPlan, type Leg, type Stop } from '../../../shared/types.ts';
import { placeById, type Place } from '../data/places.ts';
import { addDays } from './time.ts';

type Point = { lat: number; lng: number };

export function travel(a: Point, b: Point, maxWalkMinutes: number): Leg {
  const rad = Math.PI / 180;
  const s = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  const exact = 2 * 6371 * Math.asin(Math.sqrt(s)) * 1.3;
  const km = Math.round(exact * 10) / 10;
  const walk = Math.max(3, Math.ceil((exact / 4.5) * 60));
  if (walk <= maxWalkMinutes) return { mode: 'walk', minutes: walk, km };
  return { mode: 'transit', minutes: Math.ceil(12 + (exact / (exact > 15 ? 45 : 18)) * 60), km };
}

export function nextStop(place: Place, prev: Stop | undefined, c: Constraints, currency: Currency = 'EUR'): Stop {
  const leg = prev ? travel(prev, place, c.maxWalkMinutes) : null;
  const arrive = Math.max(prev ? prev.leave + leg!.minutes : c.dayStart, place.open);
  const { id, name, cost, fact, lat, lng, open, close, interests, photoUrl, address, rating, category } = place;
  return {
    placeId: id,
    name,
    arrive,
    leave: arrive + place.duration,
    cost: convertFromEur(cost, currency),
    leg,
    fact,
    lat,
    lng,
    open,
    close,
    interests,
    photoUrl: photoUrl ?? null,
    address: address ?? null,
    rating: rating ?? null,
    category: category ?? null,
  };
}

export function scheduleDay(date: string, ids: string[], c: Constraints, currency: Currency = 'EUR'): DayPlan {
  const stops: Stop[] = [];
  for (const id of ids) {
    const place = placeById.get(id);
    if (place) stops.push(nextStop(place, stops.at(-1), c, currency));
  }
  return { date, stops };
}

export const schedule = (startDate: string, order: string[][], c: Constraints, currency: Currency = 'EUR') =>
  order.map((ids, i) => scheduleDay(addDays(startDate, i), ids, c, currency));
export const orderOf = (days: DayPlan[]) => days.map((d) => d.stops.map((s) => s.placeId));
export const costOf = (days: DayPlan[], currency: Currency = 'EUR') =>
  days.flatMap((d) => d.stops).reduce((n, s) => n + convertFromEur(placeById.get(s.placeId)?.cost ?? 0, currency), 0);
