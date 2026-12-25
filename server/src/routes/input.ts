import { z } from 'zod';
import { CURRENCIES, INTERESTS, PACES, type Pace } from '../../../shared/types.ts';
import { placeById } from '../data/places.ts';

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as [T, ...T[]];
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD').refine((v) => { const d = new Date(`${v}T00:00:00Z`); return !Number.isNaN(+d) && d.toISOString().startsWith(v); }, 'This date does not exist');
const placeId = z.string().min(1).max(120).refine((id) => placeById.has(id), 'This place does not exist');

export const tripRequest = z.object({
  city: z.string().trim().min(2, 'Enter a city or region name').max(100),
  startDate: date,
  days: z.number().int().min(1).max(5),
  budget: z.number().min(0).max(5_000_000),
  currency: z.enum(CURRENCIES).optional().default('EUR'),
  interests: z.array(z.enum(INTERESTS)).min(1, 'Choose at least one interest').transform((v) => [...new Set(v)]),
  pace: z.enum(keys<Pace>(PACES)),
  note: z.string().max(500).default(''),
});
export const shot = z.enum(['zero', 'few']);
export const constraints = z.object({
  maxWalkMinutes: z.number().min(3).max(60), dayStart: z.number().min(0).max(1440), dayEnd: z.number().min(0).max(1440), maxStops: z.number().int().min(1).max(6),
  mustInclude: z.array(z.string()).max(40), avoid: z.array(z.string()).max(40), notes: z.array(z.string()), conflicts: z.array(z.string()), missing: z.array(z.string()),
});
export const order = z.array(z.array(placeId).max(12)).min(1).max(5);
export const rawOrder = z.array(z.array(z.string().min(1).max(120)).max(12)).min(1).max(5);

const legSchema = z.object({
  mode: z.enum(['walk', 'transit']),
  minutes: z.number().min(0),
  km: z.number().min(0),
});

const stopSchema = z.object({
  placeId: z.string().min(1),
  name: z.string().min(1),
  arrive: z.number(),
  leave: z.number(),
  cost: z.number().min(0),
  leg: legSchema.nullable(),
  fact: z.string(),
  lat: z.number(),
  lng: z.number(),
  open: z.number(),
  close: z.number(),
  interests: z.array(z.enum(INTERESTS)),
  photoUrl: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  rating: z.number().nullable().optional(),
  category: z.string().nullable().optional(),
  visited: z.boolean().optional(),
});

export const savedTrip = z.object({
  id: z.string().min(1).max(100),
  createdAt: z.string().min(1).max(60),
  request: tripRequest,
  cityLabel: z.string().max(120).optional(),
  center: z.object({ lat: z.number(), lng: z.number() }).optional(),
  placesSource: z.enum(['google', 'osm-wiki', 'curated']).optional(),
  constraints,
  days: z.array(z.object({ date: date, stops: z.array(stopSchema).max(12) })).min(1).max(5),
  totalCost: z.number().min(0),
  summary: z.string().max(1000),
  notes: z.array(z.string().max(500)).max(20),
  mode: z.enum(['live', 'demo', 'fallback']),
});

export class BadInput extends Error {}
export function read<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (r.success) return r.data;
  const i = r.error.issues[0]!;
  throw new BadInput(`${i.path.join('.') || 'input'}: ${i.message}`);
}
