import { Router } from 'express';
import { z } from 'zod';
import { googleMapsApiKey } from '../config.ts';
import { resolveCityPlaces } from '../services/placesService.ts';
import { read } from './input.ts';

const PHOTO_REF_RE = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

export function placesRoutes() {
  const r = Router();

  r.get('/search', async (req, res, next) => {
    try {
      const q = read(z.object({ city: z.string().trim().min(2).max(100) }), req.query);
      const resolved = await resolveCityPlaces(q.city);
      res.json({
        city: resolved.displayName,
        cityKey: resolved.cityKey,
        center: resolved.center,
        source: resolved.source,
        count: resolved.places.length,
        places: resolved.places,
      });
    } catch (e) {
      next(e);
    }
  });

  r.get('/photo', async (req, res) => {
    const key = googleMapsApiKey();
    const ref = typeof req.query.ref === 'string' ? req.query.ref : '';
    if (!key || !PHOTO_REF_RE.test(ref)) {
      res.status(404).end();
      return;
    }
    try {
      const upstream = await fetch(
        `https://places.googleapis.com/v1/${ref}/media?maxWidthPx=800&key=${encodeURIComponent(key)}`,
        { redirect: 'follow', signal: AbortSignal.timeout(10_000) },
      );
      if (!upstream.ok) {
        res.status(404).end();
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('content-type', contentType);
      res.setHeader('cache-control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(502).end();
    }
  });

  return r;
}
