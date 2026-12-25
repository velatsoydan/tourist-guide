import type { Stop, Trip } from '../../../shared/types.ts';
import { clock, localDate, niceDate } from './format.ts';

export const QUESTIONS = ['What is my next stop?', 'What is the plan today?', 'Tell me about this place', 'How do I get there?', 'How much does it cost?'];

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const COMMON = new Set(['museum', 'museums', 'istanbul', 'izmir', 'palace', 'mosque', 'park', 'tower', 'hill', 'market', 'bazaar', 'streets', 'avenue', 'shore', 'tour', 'fish', 'waterfront', 'plan']);

type Found = { stop: Stop; date: string };

export function position(trip: Trip, now: Date): { current?: Found; next?: Found } {
  const today = localDate(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  const all = trip.days.flatMap((d) => d.stops.map((stop) => ({ stop, date: d.date })));
  return {
    current: all.find((x) => x.date === today && x.stop.arrive <= minute && minute < x.stop.leave),
    next: all.find((x) => x.date > today || (x.date === today && x.stop.arrive > minute)),
  };
}

function named(trip: Trip, text: string): Stop | undefined {
  const stops = trip.days.flatMap((d) => d.stops);
  const words = new Set(text.split(' '));
  return stops.find((s) => text.includes(plain(s.name))) ?? stops.find((s) => plain(s.name).split(' ').some((w) => w.length > 3 && !COMMON.has(w) && words.has(w)));
}

/** Answers a fixed set of questions from the saved trip. It never needs a connection. */
export function answer(trip: Trip, question: string, now = new Date()): string {
  const q = plain(question);
  const { current, next } = position(trip, now);
  const mentioned = named(trip, q);
  const place = mentioned ?? current?.stop ?? next?.stop;
  const when = (f: Found) => `${f.date === localDate(now) ? 'today' : `on ${niceDate(f.date)}`} at ${clock(f.stop.arrive)}`;

  if (/\bnext\b/.test(q)) return next ? `Your next stop is ${next.stop.name}, ${when(next)}.` : 'You have no more stops. Your trip is finished.';
  if (/\b(plan|today|program|schedule)\b/.test(q)) {
    const today = localDate(now);
    const day = trip.days.find((d) => d.date === today) ?? trip.days.find((d) => d.date > today);
    if (!day) return 'Your trip is finished.';
    if (!day.stops.length) return `There are no stops on ${niceDate(day.date)}.`;
    return `${day.date === today ? 'Today' : `Your next day is ${niceDate(day.date)}`}: ${day.stops.map((s) => `${clock(s.arrive)} ${s.name}`).join(', ')}.`;
  }
  if (/\b(cost|costs|price|pay|money|budget|expensive)\b/.test(q)) {
    const cur = trip.request.currency ?? 'EUR';
    return mentioned ? `${mentioned.name} ${mentioned.cost ? `costs about ${mentioned.cost} ${cur}` : 'is free'} in the saved data.` : `The whole plan costs about ${trip.totalCost} ${cur}. Your budget is ${trip.request.budget} ${cur}.`;
  }
  if (!place) return 'Your trip has no more stops.';
  if (/\b(get there|get to|go there|go to|far|way|directions?)\b/.test(q)) {
    const target = mentioned ?? next?.stop;
    if (!target) return 'You have no more stops. Your trip is finished.';
    if (!target.leg) return `${target.name} is the first stop of its day, so the way depends on your hotel.`;
    return `${target.name} is about ${target.leg.km} kilometers from the stop before it. It takes about ${target.leg.minutes} minutes ${target.leg.mode === 'walk' ? 'on foot' : 'by public transport'}.`;
  }
  if (/\b(open|opens|close|closes|closed|hours)\b/.test(q)) return `${place.name} is open from ${clock(place.open)} to ${clock(place.close)} in the saved data.`;
  if (mentioned || /\b(tell|about|what is|history|information|info)\b/.test(q)) return `${place.name}. ${place.fact}`;
  return 'I cannot answer that offline. Try one of the suggested questions, or name a place in your trip.';
}
