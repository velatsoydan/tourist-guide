import type { Constraints, Interest, TripRequest } from '../../../shared/types.ts';
import { placesOf } from '../data/places.ts';
import type { Message } from '../llm/provider.ts';
import { buildSystem, section } from '../prompts/base.ts';
import { plannerSchema, type PlannerOutput } from '../prompts/schemas.ts';
import { TEMPLATES } from '../prompts/templates.ts';
import { checkPlan } from '../tools/checkPlan.ts';
import { draftPlan, searchPlaces } from '../tools/planning.ts';
import { costOf, schedule } from '../tools/schedule.ts';
import { clock, tripDates, WEEKDAYS, weekday } from '../tools/time.ts';
import { describe } from './analyzer.ts';
import { ask, record, type Run } from './run.ts';

const MAX_TURNS = 7;
export interface Issue { day: number | null; problem: string }

/** The demo planner uses the same tools in the same order as a careful model would. */
function demoTurns(req: TripRequest, c: Constraints, round: number, current: string[][] | null, issues: Issue[]): PlannerOutput[] {
  const wanted = issues.flatMap((i) => req.interests.filter((x) => i.problem.toLowerCase().includes(x)));
  const plan = current ? draftPlan(req, c, { keep: current, maxTotal: req.budget, prefer: wanted }) : draftPlan(req, c);
  const base = { interest: null, maxCost: null, days: null };
  const searches: (Interest | null)[] = round === 1 ? req.interests.slice(0, 3) : wanted.length ? wanted.slice(0, 2) : [null];
  return [
    ...searches.map((interest): PlannerOutput => ({ ...base, action: 'search_places', interest, reason: interest ? `I look for places that fit ${interest}.` : 'I look for more places to fill the free time.' })),
    { ...base, action: 'check_plan', days: plan, reason: round === 1 ? 'I have a draft with nearby places on the same day, and I test it.' : 'I keep the good stops, solve the issues of the reviewer, and test again.' },
    { ...base, action: 'final', days: plan, reason: 'The draft keeps the time rules, so I hand it over.' },
  ];
}

export async function plan(run: Run, req: TripRequest, c: Constraints, round: number, current: string[][] | null, issues: Issue[]): Promise<string[][]> {
  const currency = req.currency ?? 'EUR';
  const schema = plannerSchema(placesOf(req.city).map((p) => p.id));
  const system = buildSystem(TEMPLATES.planner, schema, run.shot);
  const messages: Message[] = [{ role: 'user', content: [
    section('trip', { city: req.city, days: tripDates(req.startDate, req.days).map((d) => `${d} ${WEEKDAYS[weekday(d)]}`), budget: req.budget, currency, interests: req.interests }),
    section('limits', describe(c)),
    ...(current ? [section('current_plan', current), section('issues', issues.map((i) => `${i.day ? `Day ${i.day}: ` : ''}${i.problem}`).join('\n'))] : []),
    'Choose your first action.',
  ].join('\n\n') }];
  const demo = demoTurns(req, c, round, current, issues);
  const full = (days: string[][]) => Array.from({ length: req.days }, (_, i) => days[i] ?? []);
  let last: string[][] | null = null;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const out = await ask(run, {
      agent: 'planner', title: turn ? 'Decides the next action' : round === 1 ? 'Starts the plan' : 'Improves the plan', round, system, messages, schema,
      demo: () => demo[turn] ?? { ...demo.at(-1)!, days: last ?? demo.at(-1)!.days },
    });
    if (out.days) last = full(out.days);
    if (out.action === 'final') return last!;

    const started = performance.now();
    let result: unknown;
    let title: string;
    let reason: string;
    let problems: string[] = [];
    if (out.action === 'search_places') {
      const found = searchPlaces(req, c, { interest: out.interest, maxCost: out.maxCost });
      result = found;
      title = `Tool search_places(${out.interest ?? 'all'})`;
      reason = `Found ${found.length} places: ${found.slice(0, 4).map((x) => x.name).join(', ')}${found.length > 4 ? ' and more' : ''}.`;
    } else {
      const days = schedule(req.startDate, last!, c, currency);
      problems = checkPlan(days, req, c).filter((v) => v.rule !== 'budget').map((v) => v.message);
      const total = costOf(days, currency);
      result = { total_cost: total, currency, problems, times: days.map((d) => d.stops.map((s) => `${s.placeId} ${clock(s.arrive)}-${clock(s.leave)}`)) };
      title = 'Tool check_plan()';
      reason = problems.length ? `${problems.length} ${problems.length === 1 ? 'problem' : 'problems'} found.` : `No time problems. The draft costs ${total} ${currency}.`;
    }
    record(run, { agent: 'code', title, round, mode: 'live', status: problems.length ? 'problem' : 'ok', reason, ms: performance.now() - started, output: result, errors: problems });
    messages.push({ role: 'assistant', content: JSON.stringify(out) }, { role: 'user', content: `${section('tool_result', result)}\n\n${turn === MAX_TURNS - 2 ? 'This is your last turn. Choose final.' : 'Choose your next action.'}` });
  }
  return last ?? full(demo.at(-1)!.days!);
}
