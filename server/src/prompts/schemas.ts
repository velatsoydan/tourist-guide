import { z } from 'zod';
import { INTERESTS } from '../../../shared/types.ts';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be HH:MM');
const text = z.string().max(400);
const placeId = (allowed: string[]) => z.string().refine((id) => allowed.includes(id), 'is not a known place id');

export const analyzerSchema = (allowed: string[]) => z.object({
  reason: text.describe('One or two sentences: what in the request led to these limits'),
  maxWalkMinutes: z.number().int().min(3).max(60).nullable().describe('Longest single walk, null if the traveler sets no limit'),
  dayStart: time.nullable().describe('Earliest start, null if not mentioned'),
  dayEnd: time.nullable().describe('Latest end, null if not mentioned'),
  mustInclude: z.array(placeId(allowed)).max(8).describe('Places the traveler insists on'),
  avoid: z.array(placeId(allowed)).max(30).describe('Places the traveler does not want or has already seen'),
  notes: z.array(text).max(6).describe('Soft preferences that are not strict limits'),
  conflicts: z.array(text).max(6).describe('Wishes that cannot be true together'),
  missing: z.array(text).max(6).describe('Needed information that is not in the data'),
});
export type AnalyzerOutput = z.infer<ReturnType<typeof analyzerSchema>>;

export const plannerSchema = (allowed: string[]) => z.object({
  reason: text.describe('One or two sentences: why this is the next action'),
  action: z.enum(['search_places', 'check_plan', 'final']),
  interest: z.enum(INTERESTS).nullable().describe('For search_places, null means every interest'),
  maxCost: z.number().min(0).nullable().describe('For search_places, highest ticket price in EUR'),
  days: z.array(z.array(placeId(allowed)).max(8)).max(5).nullable().describe('For check_plan and final: one list of place ids per day, in visiting order'),
}).refine((v) => v.action === 'search_places' || v.days !== null, { path: ['days'], message: 'is required for check_plan and final' });
export type PlannerOutput = z.infer<ReturnType<typeof plannerSchema>>;

export const optimizerSchema = (allowed: string[]) => z.object({
  reason: text.describe('One or two sentences: how the total gets under the budget'),
  swaps: z.array(z.object({
    remove: placeId(allowed).describe('A place in the current plan'),
    add: placeId(allowed).nullable().describe('A cheaper place that is not in the plan, or null'),
    reason: text,
  })).max(20),
});
export type OptimizerOutput = z.infer<ReturnType<typeof optimizerSchema>>;

export const reviewerSchema = () => z.object({
  reason: text.describe('One or two sentences: what decided the result'),
  approved: z.boolean(),
  issues: z.array(z.object({ day: z.number().int().min(1).max(5).nullable(), problem: text })).max(8),
  summary: z.string().max(500).describe('Two sentences for the traveler, without prices or hours'),
}).refine((v) => v.approved || v.issues.length > 0, { path: ['issues'], message: 'must explain why the plan is not approved' });
export type ReviewerOutput = z.infer<ReturnType<typeof reviewerSchema>>;

export const scannerSchema = (allowed: string[]) => z.object({
  reason: text.describe('Which visible features decided the answer'),
  landmarkId: placeId(allowed).nullable().describe('null when no listed landmark is clearly visible'),
  confidence: z.enum(['low', 'medium', 'high']),
});
export type ScannerOutput = z.infer<ReturnType<typeof scannerSchema>>;
