import { Router } from 'express';
import { z } from 'zod';
import { identifyLandmark } from '../agents/scanner.ts';
import { LANDMARKS } from '../data/landmarks.ts';
import { placeById } from '../data/places.ts';
import type { Provider } from '../llm/provider.ts';
import { resolveCityPlaces } from '../services/placesService.ts';
import { read } from './input.ts';

const photo = z.object({ mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']), base64: z.string().min(100).max(6_000_000).regex(/^[A-Za-z0-9+/=]+$/) });

export function landmarkRoutes(provider: () => Provider | null) {
  return Router()
    .get('/', async (_req, res) => {
      if (!process.env.VITEST) {
        await Promise.allSettled([resolveCityPlaces('Istanbul'), resolveCityPlaces('Izmir')]);
      }
      res.json(LANDMARKS.map((l) => ({ ...l, photoUrl: placeById.get(l.placeId)?.photoUrl ?? null })));
    })
    .post('/identify', async (req, res) => {
      const image = read(photo, req.body);
      const p = provider();
      if (!p) { res.status(409).json({ error: 'Photo recognition needs an AI key. Choose the landmark yourself.' }); return; }
      try { res.json(await identifyLandmark(p, image)); } catch (e) { res.status(502).json({ error: (e as Error).message }); }
    });
}
