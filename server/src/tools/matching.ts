import type { Host, HostMatch, Interest } from '../../../shared/types.ts';
import { tripDates, weekday } from './time.ts';

export const WEIGHTS = { interests: 0.5, language: 0.3, availability: 0.2 };
export interface MatchQuery { interests: Interest[]; languages: string[]; startDate: string; days: number }

/** Score = 0.5 x shared interests + 0.3 x shared language + 0.2 x availability. */
export function matchHost(q: MatchQuery, host: Host): HostMatch {
  const common = host.interests.filter((i) => q.interests.includes(i));
  const all = new Set([...q.interests, ...host.interests]);
  const sharedLanguages = host.languages.filter((l) => q.languages.includes(l));
  const dates = tripDates(q.startDate, q.days);
  const freeDates = dates.filter((d) => host.freeDays.includes(weekday(d)));
  const parts = { interests: common.length / all.size, language: sharedLanguages.length ? 1 : 0, availability: freeDates.length / dates.length };
  const total = WEIGHTS.interests * parts.interests + WEIGHTS.language * parts.language + WEIGHTS.availability * parts.availability;
  return { host, total: Math.round(total * 100) / 100, parts, common, sharedLanguages, freeDates };
}
export const matchHosts = (q: MatchQuery, hosts: Host[]) =>
  hosts.map((h) => matchHost(q, h)).filter((m) => m.freeDates.length > 0).sort((a, b) => b.total - a.total);
