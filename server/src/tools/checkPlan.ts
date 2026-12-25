import { convertFromEur, type Constraints, type DayPlan, type TripRequest, type Violation } from '../../../shared/types.ts';
import { placeById, sameCity } from '../data/places.ts';
import { travel } from './schedule.ts';
import { clock, WEEKDAYS, weekday } from './time.ts';

export function checkPlan(days: DayPlan[], req: TripRequest, c: Constraints): Violation[] {
  const currency = req.currency ?? 'EUR';
  const found: Violation[] = [];
  const add = (rule: Violation['rule'], message: string, ...placeIds: string[]) => found.push({ rule, message, placeIds });
  const seen = new Set<string>();
  const paid: string[] = [];
  let total = 0;

  for (const day of days) {
    if (day.stops.length > c.maxStops) add('too-many-stops', `${day.date} has ${day.stops.length} stops, the limit is ${c.maxStops}`, ...day.stops.map((s) => s.placeId));
    day.stops.forEach((stop, i) => {
      const place = placeById.get(stop.placeId);
      if (!place || !sameCity(place.city, req.city)) return add('unknown-place', `"${stop.placeId}" is not a known place in this city`, stop.placeId);
      const stopCost = convertFromEur(place.cost, currency);
      total += stopCost;
      if (stopCost) paid.push(place.id);
      if (seen.has(place.id)) add('duplicate', `${place.name} is planned twice`, place.id);
      seen.add(place.id);
      if (c.avoid.includes(place.id)) add('avoided', `The traveler does not want to visit ${place.name}`, place.id);
      if (place.closedDays.includes(weekday(day.date))) add('closed-day', `${place.name} is closed on ${WEEKDAYS[weekday(day.date)]}, ${day.date}`, place.id);
      if (stop.arrive < place.open || stop.leave > place.close) add('opening-hours', `${place.name} is open ${clock(place.open)}-${clock(place.close)}, but the visit is ${clock(stop.arrive)}-${clock(stop.leave)}`, place.id);
      if (stop.leave > c.dayEnd) add('day-end', `${place.name} would end at ${clock(stop.leave)}, after ${clock(c.dayEnd)}`, place.id);
      const prev = day.stops[i - 1];
      if (prev && stop.arrive < prev.leave + travel(prev, place, c.maxWalkMinutes).minutes) add('travel-time', `There is not enough time to go from ${prev.name} to ${place.name}`, place.id);
    });
  }
  if (total > req.budget) add('budget', `The plan costs ${total} ${currency}, the budget is ${req.budget} ${currency}`, ...paid);
  return found;
}
