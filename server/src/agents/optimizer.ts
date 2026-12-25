import { convertFromEur, type Constraints, type TripRequest } from '../../../shared/types.ts';
import { placeById, placesOf } from '../data/places.ts';
import { buildSystem, section } from '../prompts/base.ts';
import { optimizerSchema } from '../prompts/schemas.ts';
import { TEMPLATES } from '../prompts/templates.ts';
import { applySwaps, cheaperPlan, searchPlaces } from '../tools/planning.ts';
import { costOf, schedule } from '../tools/schedule.ts';
import { describe } from './analyzer.ts';
import { ask, type Run } from './run.ts';

export async function optimize(run: Run, req: TripRequest, c: Constraints, round: number, order: string[][]): Promise<string[][]> {
  const currency = req.currency ?? 'EUR';
  const schema = optimizerSchema(placesOf(req.city).map((p) => p.id));
  const used = order.flat();
  const currentTotal = costOf(schedule(req.startDate, order, c, currency), currency);
  const user = [
    section('budget', { budget: req.budget, currency, total: currentTotal }),
    section('plan', order.map((ids, i) => ({ day: i + 1, stops: ids.map((id) => { const p = placeById.get(id)!; return { id, cost: convertFromEur(p.cost, currency), interests: p.interests }; }) }))),
    section('alternatives', searchPlaces(req, c, { interest: null, maxCost: convertFromEur(15, currency) }).filter((x) => !used.includes(x.id))),
    section('limits', describe(c)),
  ].join('\n\n');
  const out = await ask(run, {
    agent: 'optimizer', title: 'Brings the cost under the budget', round, system: buildSystem(TEMPLATES.optimizer, schema, run.shot), messages: [{ role: 'user', content: user }], schema,
    demo: () => {
      const swaps = cheaperPlan(req, c, order);
      const nextTotal = costOf(schedule(req.startDate, applySwaps(order, swaps), c, currency), currency);
      return { reason: `${swaps.length} ${swaps.length === 1 ? 'change brings' : 'changes bring'} the total to ${nextTotal} ${currency}.`, swaps };
    },
  });
  return applySwaps(order, out.swaps);
}
