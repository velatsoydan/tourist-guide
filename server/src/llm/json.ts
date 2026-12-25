import type { z } from 'zod';

export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: string[] };

/** Reads the JSON object in a model answer and checks it against the schema. */
export function parseAnswer<T>(text: string, schema: z.ZodType<T>): Parsed<T> {
  const from = text.indexOf('{');
  const to = text.lastIndexOf('}');
  if (from < 0 || to < from) return { ok: false, errors: ['The answer has no JSON object.'] };
  let value: unknown;
  try { value = JSON.parse(text.slice(from, to + 1)); } catch { return { ok: false, errors: ['The answer is not valid JSON.'] }; }
  const result = schema.safeParse(value);
  if (result.success) return { ok: true, value: result.data };
  return { ok: false, errors: result.error.issues.slice(0, 8).map((i) => `${i.path.join('.') || 'answer'}: ${i.message}`) };
}
