import { Router } from 'express';
import { z } from 'zod';
import type { Benchmark } from '../../../shared/types.ts';
import { CASES, comparePrompt, scoreCase } from '../agents/lab.ts';
import { benchmark } from '../benchmark.ts';
import type { Provider } from '../llm/provider.ts';
import { read, shot } from './input.ts';

export function labRoutes(provider: () => Provider | null) {
  let saved: Promise<Benchmark> | null = null;
  return Router()
    .get('/cases', (_req, res) => { res.json(CASES.map(({ id, note, expects }) => ({ id, note, expects }))); })
    .post('/compare', async (req, res) => {
      const x = read(z.object({ note: z.string().max(500), shot, city: z.string().trim().min(2).max(100).optional().default('Istanbul') }), req.body);
      try { res.json(await comparePrompt(provider(), x.note, x.shot, x.city)); } catch (e) { res.status(502).json({ error: (e as Error).message }); }
    })
    .post('/score', async (req, res) => {
      const x = read(z.object({ caseId: z.enum(CASES.map((c) => c.id) as [string, ...string[]]), method: z.enum(['zero', 'few', 'rules']) }), req.body);
      if (x.method !== 'rules' && !provider()) { res.status(409).json({ error: 'This test needs an AI key.' }); return; }
      try { res.json(await scoreCase(provider(), x.caseId, x.method)); } catch (e) { res.status(502).json({ error: (e as Error).message }); }
    })
    .post('/benchmark', async (_req, res) => { res.json(await (saved ??= benchmark(300))); });
}
