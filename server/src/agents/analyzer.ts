import { convertFromEur, PACES, type City, type Constraints, type TripRequest } from '../../../shared/types.ts';
import { placeById, placesOf } from '../data/places.ts';
import { buildSystem, safe, section } from '../prompts/base.ts';
import { analyzerSchema, type AnalyzerOutput } from '../prompts/schemas.ts';
import { TEMPLATES } from '../prompts/templates.ts';
import { clock, tripDates, WEEKDAYS, weekday } from '../tools/time.ts';
import { ask, type Run } from './run.ts';

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[’]/g, "'");
const COMMON = new Set(['istanbul', 'izmir', 'museum', 'museums', 'mosque', 'palace', 'tower', 'park', 'hill', 'market', 'bazaar', 'streets', 'avenue', 'shore', 'waterfront', 'tour', 'fish', 'sandwich', 'seaside', 'fortress', 'archaeology', 'grand', 'blue', 'clock', 'promenade', 'ferry', 'sunset', 'deck', 'cafes', 'innocence', 'modern', 'square', 'street', 'center', 'central', 'national', 'royal', 'city', 'garden', 'bridge', 'temple', 'church', 'cathedral', 'castle']);

function placesIn(text: string, city: City): string[] {
  const words = text.split(/[^a-z0-9']+/);
  return placesOf(city).filter((p) => {
    const name = plain(p.name).replace(/\(|\)/g, '');
    return text.includes(name) || name.split(' ').some((w) => w.length > 3 && !COMMON.has(w) && words.includes(w));
  }).map((p) => p.id);
}

const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

export function analyzeByRules(req: Pick<TripRequest, 'city' | 'note' | 'startDate' | 'days' | 'budget' | 'currency'>): AnalyzerOutput {
  const currency = req.currency ?? 'EUR';
  const note = plain(req.note);
  const out: AnalyzerOutput = { reason: '', maxWalkMinutes: null, dayStart: null, dayEnd: null, mustInclude: [], avoid: [], notes: [], conflicts: [], missing: [] };
  const why: string[] = [];

  for (const part of note.split(/[.!?;\n]|\bbut\b/)) {
    const ids = placesIn(part, req.city);
    const no = /\b(no|not|don't|dont|avoid|skip|without|already|hate|except)\b/.test(part);
    if (no) out.avoid.push(...ids, ...(/museums/.test(part) ? placesOf(req.city).filter((p) => /museum|modern/i.test(p.name)).map((p) => p.id) : []));
    else if (/\b(must|need|want|have to|definitely|insist|please)\b/.test(part)) out.mustInclude.push(...ids);
  }
  out.mustInclude = [...new Set(out.mustInclude)].slice(0, 8);
  out.avoid = [...new Set(out.avoid)].filter((id) => !out.mustInclude.includes(id));
  if (out.mustInclude.length) why.push('The note names places that must be in the plan.');
  if (out.avoid.length) why.push('The note names places to leave out.');

  if (/grandm|grandf|grandpar|elderly|wheelchair|stroller|baby|toddler|knee|(cannot|can't|not|no|less|short) (\w+ )?walk/.test(note)) {
    out.maxWalkMinutes = 10;
    why.push('Long walks are a problem for this group.');
  }
  const start = /(?:start|nothing|begin|not)\D{0,20}(?:after|before|at|until)\s*(\d{1,2})/.exec(note);
  if (start && +start[1]! >= 8 && +start[1]! <= 13) { out.dayStart = `${start[1]!.padStart(2, '0')}:00`; why.push('A later start is requested.'); }
  if (/vegetarian|vegan|halal|gluten/.test(note)) { out.notes.push('Respect the food preference in the note'); out.missing.push('Food options of the places are not in the data'); }
  if (/\b(kid|kids|child|children|family)\b/.test(note)) out.notes.push('Prefer places that suit children');
  if (/budget|free of charge|unlimited|\beur\b|\btry\b|\busd\b|€|₺|\$/.test(note)) out.conflicts.push('The note talks about money. The budget of the form stays the limit');

  const dates = tripDates(req.startDate, req.days);
  for (const id of out.mustInclude) {
    const p = placeById.get(id)!;
    if (dates.every((d) => p.closedDays.includes(weekday(d)))) out.conflicts.push(`${p.name} is closed on every day of the trip`);
  }
  if (out.mustInclude.reduce((n, id) => n + convertFromEur(placeById.get(id)!.cost, currency), 0) > req.budget) out.conflicts.push('The required places cost more than the budget');
  out.reason = why.join(' ') || 'The note sets no strict limits, so the form decides.';
  return out;
}

export function analyzerPrompt(req: TripRequest, run: Pick<Run, 'shot'>) {
  const currency = req.currency ?? 'EUR';
  const places = placesOf(req.city);
  const schema = analyzerSchema(places.map((p) => p.id));
  const user = [
    section('trip', { city: req.city, dates: tripDates(req.startDate, req.days).map((d) => `${d} ${WEEKDAYS[weekday(d)]}`), budget: req.budget, currency, interests: req.interests, pace: req.pace }),
    section('places', places.map((p) => `${p.id}: ${p.name}`).join('\n')),
    section('user_note', safe(req.note) || '(empty)'),
  ].join('\n\n');
  return { schema, system: buildSystem(TEMPLATES.analyzer, schema, run.shot), user };
}

export function toConstraints(req: TripRequest, out: AnalyzerOutput): Constraints {
  const start = out.dayStart ? toMinutes(out.dayStart) : 9 * 60 + 30;
  const end = out.dayEnd ? toMinutes(out.dayEnd) : 21 * 60;
  const possible = end - start >= 120;
  return {
    maxWalkMinutes: out.maxWalkMinutes ?? 25, dayStart: possible ? start : 9 * 60 + 30, dayEnd: possible ? end : 21 * 60, maxStops: PACES[req.pace],
    mustInclude: out.mustInclude.filter((id) => !out.avoid.includes(id)), avoid: out.avoid, notes: out.notes, conflicts: out.conflicts, missing: out.missing,
  };
}

export async function analyze(run: Run, req: TripRequest): Promise<Constraints> {
  const { schema, system, user } = analyzerPrompt(req, run);
  const out = await ask(run, { agent: 'analyzer', title: 'Reads the request and sets the limits', round: 1, system, messages: [{ role: 'user', content: user }], schema, demo: () => analyzeByRules(req) });
  return toConstraints(req, out);
}

export const describe = (c: Constraints) => ({
  day: `${clock(c.dayStart)}-${clock(c.dayEnd)}`, max_stops_per_day: c.maxStops, longest_walk_minutes: c.maxWalkMinutes, mustInclude: c.mustInclude, avoid: c.avoid, notes: c.notes.map(safe),
});
