import { INTERESTS, PACES, type Benchmark, type City, type DayPlan, type Pace, type TripRequest } from '../../shared/types.ts';
import { runTrip } from './agents/orchestrator.ts';
import { analyzeByRules, toConstraints } from './agents/analyzer.ts';
import { PLACES, placesOf } from './data/places.ts';
import { schedule, travel } from './tools/schedule.ts';
import { addDays } from './tools/time.ts';

/** A second, separate check, so the app is not judged by its own checker. */
function valid(days: DayPlan[], req: TripRequest): boolean {
  const stops = days.flatMap((d) => d.stops.map((s) => ({ ...s, date: d.date })));
  const info = (id: string) => PLACES.find((x) => x.id === id && x.city === req.city)!;
  return stops.reduce((n, s) => n + info(s.placeId).cost, 0) <= req.budget
    && new Set(stops.map((s) => s.placeId)).size === stops.length
    && stops.every((s) => {
      const p = info(s.placeId);
      return s.arrive >= p.open && s.leave <= p.close && s.leave <= 21 * 60 && s.leave - s.arrive === p.duration && !p.closedDays.includes(new Date(`${s.date}T12:00:00Z`).getUTCDay());
    })
    && days.every((d) => d.stops.length <= PACES[req.pace] && d.stops.every((s, i) => !i || s.arrive - d.stops[i - 1]!.leave >= travel(d.stops[i - 1]!, s, 25).minutes));
}

/** Random trips from a fixed seed. "Unchecked" are random suitable places without any control. */
export async function benchmark(count: number): Promise<Benchmark> {
  let seed = 344;
  const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const pick = <T>(a: readonly T[]) => a[Math.floor(random() * a.length)]!;
  const shuffle = <T>(a: readonly T[]) => a.map((v) => [random(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const started = performance.now();
  const result = { unchecked: 0, pipeline: 0, everyDayPlanned: 0 };

  for (let n = 0; n < count; n++) {
    const pace = pick(Object.keys(PACES) as Pace[]);
    const req: TripRequest = {
      city: pick<City>(['istanbul', 'izmir']), startDate: addDays('2027-01-01', Math.floor(random() * 365)), days: 1 + Math.floor(random() * 5), budget: Math.floor(random() * 41) * 10, currency: 'EUR',
      interests: shuffle(INTERESTS).slice(0, 1 + Math.floor(random() * 3)), pace, note: '',
    };
    const suitable = shuffle(placesOf(req.city).filter((p) => p.cost <= req.budget && p.interests.some((i) => req.interests.includes(i)))).map((p) => p.id);
    const naive = Array.from({ length: req.days }, (_, d) => suitable.slice(d * PACES[pace], (d + 1) * PACES[pace]));
    if (valid(schedule(req.startDate, naive, toConstraints(req, analyzeByRules(req))), req)) result.unchecked++;
    const { trip } = await runTrip(req, { provider: null, shot: 'few' });
    if (valid(trip.days, req)) result.pipeline++;
    if (trip.days.every((d) => d.stops.length)) result.everyDayPlanned++;
  }
  return { trips: count, ...result, ms: performance.now() - started };
}
