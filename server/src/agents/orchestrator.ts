import { randomUUID } from 'node:crypto';
import type { PlacesSource, RunEvent, RunMode, Shot, TraceStep, Trip, TripRequest, Violation } from '../../../shared/types.ts';
import type { Provider } from '../llm/provider.ts';
import { resolveCityPlaces } from '../services/placesService.ts';
import { checkPlan } from '../tools/checkPlan.ts';
import { repairPlan, shortenRoute } from '../tools/planning.ts';
import { costOf, schedule } from '../tools/schedule.ts';
import { analyze } from './analyzer.ts';
import { optimize } from './optimizer.ts';
import { plan, type Issue } from './planner.ts';
import { review } from './reviewer.ts';
import { record, type Run } from './run.ts';

const MAX_ROUNDS = 3;
const MAX_BUDGET_ATTEMPTS = 2;

const SOURCE_LABELS: Record<PlacesSource, string> = {
  google: 'Google Places API',
  'osm-wiki': 'OpenStreetMap + Wikipedia/Wikimedia Commons',
  curated: 'Local dataset',
};

export function modeOf(steps: TraceStep[]): RunMode {
  const modes = new Set(steps.filter((s) => s.agent !== 'code').map((s) => s.mode));
  return modes.has('fallback') ? 'fallback' : modes.has('live') ? 'live' : 'demo';
}

export async function runTrip(req: TripRequest, options: { provider: Provider | null; shot: Shot; emit?: (e: RunEvent) => void }): Promise<{ trip: Trip; steps: TraceStep[] }> {
  const currency = req.currency ?? 'EUR';
  const normalizedReq: TripRequest = { ...req, currency };
  const emit = options.emit ?? (() => {});
  const run: Run = { provider: options.provider, shot: options.shot, emit, steps: [] };
  emit({ type: 'start', mode: options.provider ? 'live' : 'demo', model: options.provider?.model ?? null, shot: options.shot });

  const fetchStarted = performance.now();
  emit({ type: 'step-start', agent: 'code', title: 'Loads real places and photos', round: 1 });
  const resolved = await resolveCityPlaces(normalizedReq.city, normalizedReq.interests);
  const photoCount = resolved.places.filter((p) => Boolean(p.photoUrl)).length;
  record(run, {
    agent: 'code',
    title: 'Loads real places and photos',
    round: 1,
    mode: 'live',
    status: 'ok',
    ms: performance.now() - fetchStarted,
    reason: `Loaded ${resolved.places.length} real places (${photoCount} with photos) in ${resolved.displayName} via ${SOURCE_LABELS[resolved.source]}.`,
    output: { city: resolved.displayName, source: resolved.source, center: resolved.center, places: resolved.places.length, photos: photoCount },
  });

  const c = await analyze(run, normalizedReq);
  const check = (order: string[][], title: string, round: number): Violation[] => {
    const started = performance.now();
    const days = schedule(normalizedReq.startDate, order, c, currency);
    const found = checkPlan(days, normalizedReq, c);
    const total = costOf(days, currency);
    record(run, {
      agent: 'code', title, round, mode: 'live', status: found.length ? 'problem' : 'ok', ms: performance.now() - started, errors: found.map((v) => v.message),
      reason: found.length ? found.map((v) => v.message).join('. ') + '.' : `Every rule is met. Total cost ${total} ${currency}.`, output: { total_cost: total, currency, violations: found },
    });
    return found;
  };

  let order: string[][] | null = null;
  let issues: Issue[] = [];
  let summary = '';
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    order = await plan(run, normalizedReq, c, round, order, issues);
    let found = check(order, 'Checks the plan', round);
    for (let attempt = 0; attempt < MAX_BUDGET_ATTEMPTS && found.some((v) => v.rule === 'budget'); attempt++) {
      order = await optimize(run, normalizedReq, c, round, order);
      found = check(order, 'Checks the plan again', round);
    }
    if (found.length && round < MAX_ROUNDS) {
      issues = found.map((v) => ({ day: null, problem: v.message }));
      continue;
    }
    const routeStarted = performance.now();
    const route = shortenRoute(normalizedReq, c, order);
    if (route.saved) {
      order = route.order;
      record(run, { agent: 'code', title: 'Shortens the route', round, mode: 'live', status: 'ok', ms: performance.now() - routeStarted, output: { order }, reason: `A better order of stops saves ${route.saved} minutes of travel.` });
    }
    const verdict = await review(run, normalizedReq, c, round, schedule(normalizedReq.startDate, order, c, currency));
    summary = verdict.summary;
    issues = verdict.issues;
    if (verdict.approved) break;
  }

  const started = performance.now();
  const { days, removed } = repairPlan(normalizedReq, c, order!);
  const totalCost = costOf(days, currency);
  record(run, {
    agent: 'code', title: 'Final safety check', round: 1, mode: 'live', status: 'ok', ms: performance.now() - started, output: { removed },
    reason: removed.length ? `Removed to keep the plan possible: ${removed.join(', ')}.` : `The plan is valid. Total cost ${totalCost} ${currency} of ${normalizedReq.budget} ${currency}.`,
  });

  const notes = [
    ...c.conflicts, ...c.missing,
    ...(removed.length ? [`Removed to keep the plan possible: ${removed.join(', ')}`] : []),
    ...(days.some((d) => !d.stops.length) ? ['Some days are empty. A larger budget or more interests will help'] : []),
  ];
  const trip: Trip = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    request: { ...normalizedReq, city: resolved.displayName },
    cityLabel: resolved.displayName,
    center: resolved.center,
    placesSource: resolved.source,
    constraints: c,
    days,
    totalCost,
    summary,
    notes,
    mode: modeOf(run.steps),
  };
  emit({ type: 'done', trip });
  return { trip, steps: run.steps };
}
