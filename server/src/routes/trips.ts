import { Router } from 'express';
import { z } from 'zod';
import { convertFromEur, type RunEvent } from '../../../shared/types.ts';
import { runTrip } from '../agents/orchestrator.ts';
import type { AuthedRequest } from '../auth.ts';
import { placesOf } from '../data/places.ts';
import type { TripStore } from '../db.ts';
import type { Provider } from '../llm/provider.ts';
import { resolveCityPlaces } from '../services/placesService.ts';
import { checkPlan } from '../tools/checkPlan.ts';
import { possibleSwaps } from '../tools/planning.ts';
import { costOf, schedule } from '../tools/schedule.ts';
import { BadInput, constraints, order, rawOrder, read, savedTrip, shot, tripRequest } from './input.ts';

const checklistItemSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(180),
  category: z.enum(['essentials', 'weather', 'clothing', 'tech', 'custom']),
  checked: z.boolean(),
  reason: z.string().max(160).optional(),
});

export function tripRoutes(provider: () => Provider | null, store: TripStore) {
  const r = Router();

  r.get('/', (req: AuthedRequest, res) => {
    res.json(store.list(req.user?.id ?? null));
  });

  r.post('/', (req: AuthedRequest, res) => {
    const trip = read(savedTrip, req.body);
    res.status(201).json(store.save(trip, req.user?.id ?? null));
  });

  r.delete('/:id', (req: AuthedRequest, res) => {
    const id = read(z.string().min(1).max(100), req.params.id);
    if (!store.remove(id, req.user?.id ?? null)) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json({ deleted: true, id });
  });

  r.get('/:id/checklist', (req, res) => {
    const id = read(z.string().min(1).max(100), req.params.id);
    res.json({ items: store.getChecklist(id) });
  });

  r.put('/:id/checklist', (req: AuthedRequest, res) => {
    const id = read(z.string().min(1).max(100), req.params.id);
    const body = read(z.object({ items: z.array(checklistItemSchema).max(60) }), req.body);
    res.json({ items: store.saveChecklist(id, req.user?.id ?? null, body.items) });
  });

  r.post('/run', async (req, res) => {
    const input = read(z.object({ request: tripRequest, shot }), req.body);
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    const emit = (e: RunEvent) => { res.write(JSON.stringify(e) + '\n'); (res as unknown as { flush?: () => void }).flush?.(); };
    try {
      store.incrementAgentRuns();
      await runTrip(input.request, { provider: provider(), shot: input.shot, emit });
    } catch (e) {
      if (!(e instanceof BadInput)) console.error(e);
      emit({ type: 'error', message: e instanceof BadInput ? e.message : 'The plan could not be finished. Try again.' });
    }
    res.end();
  });

  const edit = z.object({ request: tripRequest, constraints, order: rawOrder });
  r.post('/check', async (req, res, next) => {
    try {
      const x = read(edit, req.body);
      if (placesOf(x.request.city).length === 0) await resolveCityPlaces(x.request.city, x.request.interests);
      const validOrder = read(order, x.order);
      const currency = x.request.currency ?? 'EUR';
      const days = schedule(x.request.startDate, validOrder, x.constraints, currency);
      res.json({ days, totalCost: costOf(days, currency), violations: checkPlan(days, x.request, x.constraints) });
    } catch (e) {
      next(e);
    }
  });
  r.post('/alternatives', async (req, res, next) => {
    try {
      const x = read(edit.extend({ placeId: z.string() }), req.body);
      if (placesOf(x.request.city).length === 0) await resolveCityPlaces(x.request.city, x.request.interests);
      const validOrder = read(order, x.order);
      const currency = x.request.currency ?? 'EUR';
      const options = possibleSwaps(x.request, x.constraints, validOrder, x.placeId).filter((o) => o.total <= x.request.budget && o.broken === 0).slice(0, 4);
      res.json(options.map((o) => ({
        id: o.place.id,
        name: o.place.name,
        cost: convertFromEur(o.place.cost, currency),
        interests: o.place.interests,
        fact: o.place.fact,
        photoUrl: o.place.photoUrl ?? null,
        category: o.place.category ?? null,
      })));
    } catch (e) {
      next(e);
    }
  });
  return r;
}
