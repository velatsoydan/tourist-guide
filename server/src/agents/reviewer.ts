import type { Constraints, DayPlan, TripRequest } from '../../../shared/types.ts';
import { placeById } from '../data/places.ts';
import { buildSystem, safe, section } from '../prompts/base.ts';
import { reviewerSchema, type ReviewerOutput } from '../prompts/schemas.ts';
import { TEMPLATES } from '../prompts/templates.ts';
import { draftPlan } from '../tools/planning.ts';
import { costOf, orderOf, schedule } from '../tools/schedule.ts';
import { describe } from './analyzer.ts';
import { ask, type Run } from './run.ts';

function reviewByRules(req: TripRequest, c: Constraints, days: DayPlan[]): ReviewerOutput {
  const currency = req.currency ?? 'EUR';
  const order = orderOf(days);
  const issues: ReviewerOutput['issues'] = [];
  const covered = new Set(days.flatMap((d) => d.stops.flatMap((s) => s.interests)));
  const better = schedule(req.startDate, draftPlan(req, c, { keep: order, maxTotal: req.budget, prefer: req.interests.filter((i) => !covered.has(i)) }), c, currency);
  const reachable = new Set(better.flatMap((d) => d.stops.flatMap((s) => s.interests)));

  for (const i of req.interests) if (!covered.has(i) && reachable.has(i)) issues.push({ day: null, problem: `No stop covers ${i}. Add one that fits the budget.` });
  days.forEach((d, n) => {
    const more = better[n]!.stops.length;
    if (more > d.stops.length) issues.push({ day: n + 1, problem: `Only ${d.stops.length} of ${c.maxStops} stops are planned. There is time and money for ${more}.` });
  });
  for (const id of c.mustInclude) if (!order.flat().includes(id) && better.some((d) => d.stops.some((s) => s.placeId === id))) issues.push({ day: null, problem: `${placeById.get(id)!.name} is required but missing.` });

  const names = days.flatMap((d) => d.stops.map((s) => s.name));
  return {
    approved: issues.length === 0, issues: issues.slice(0, 8),
    reason: issues.length ? 'Some wishes of the traveler can still be met.' : 'The plan covers the interests that the budget and the days allow.',
    summary: names.length ? `Your trip starts at ${names[0]}${names.length > 1 ? ` and ends at ${names.at(-1)}` : ''}. It has ${names.length} ${names.length === 1 ? 'stop' : 'stops'}, and ${days.flatMap((d) => d.stops).filter((s) => !s.cost).length} of them are free.` : 'No stop fits these limits.',
  };
}

export function review(run: Run, req: TripRequest, c: Constraints, round: number, days: DayPlan[]): Promise<ReviewerOutput> {
  const currency = req.currency ?? 'EUR';
  const schema = reviewerSchema();
  const user = [
    section('request', { city: req.city, interests: req.interests, pace: req.pace, budget: req.budget, currency, total: costOf(days, currency) }),
    section('limits', describe(c)),
    section('plan', days.map((d, i) => ({ day: i + 1, stops: d.stops.map((s) => ({ name: s.name, interests: s.interests })) }))),
    section('user_note', safe(req.note) || '(empty)'),
  ].join('\n\n');
  return ask(run, { agent: 'reviewer', title: 'Reviews the plan', round, system: buildSystem(TEMPLATES.reviewer, schema, run.shot), messages: [{ role: 'user', content: user }], schema, demo: () => reviewByRules(req, c, days) });
}
