import { Router } from 'express';
import { z } from 'zod';
import { CURRENCY_RATES, type DashboardSummary } from '../../../shared/types.ts';
import type { AuthedRequest } from '../auth.ts';
import type { TripStore } from '../db.ts';
import { fetchEditorialPhotos, fetchExchangeRates, fetchExploreDestinations, fetchWeather } from '../services/weatherService.ts';
import { read } from './input.ts';

const weatherQuery = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  days: z.coerce.number().int().min(1).max(14).optional().default(5),
});

const favoriteSchema = z.object({
  placeId: z.string().min(1).max(120),
  city: z.string().min(1).max(100),
  name: z.string().min(1).max(140),
  category: z.string().max(80).nullable().optional().default(null),
  photoUrl: z.string().max(600).nullable().optional().default(null),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export function extrasRoutes(store: TripStore) {
  const r = Router();

  r.get('/weather', async (req, res, next) => {
    try {
      const q = read(weatherQuery, req.query);
      res.json(await fetchWeather(q.lat, q.lng, q.days));
    } catch (e) {
      next(e);
    }
  });

  r.get('/rates', async (_req, res, next) => {
    try {
      res.json(await fetchExchangeRates());
    } catch (e) {
      next(e);
    }
  });

  r.get('/dashboard', async (req: AuthedRequest, res, next) => {
    try {
      const userId = req.user?.id ?? null;
      const ownerId = userId ?? 'guest';
      const trips = store.list(userId);
      const favorites = store.listFavorites(ownerId);
      const cities = new Set(trips.map((t) => (t.cityLabel || t.request.city).trim().toLowerCase()));
      const totalPlannedBudgetEur = Math.round(
        trips.reduce((sum, t) => {
          const cur = t.request.currency ?? 'EUR';
          const rate = CURRENCY_RATES[cur] || 1;
          return sum + t.totalCost / rate;
        }, 0),
      );
      const [destinations, editorial] = await Promise.all([fetchExploreDestinations(), fetchEditorialPhotos()]);
      const summary: DashboardSummary = {
        stats: {
          savedTrips: trips.length,
          citiesExplored: cities.size,
          totalPlannedBudgetEur,
          agentRuns: store.getAgentRuns(),
          favoritesCount: favorites.length,
        },
        recentTrips: trips.slice(0, 6),
        destinations,
        heroPhotoUrl: editorial.heroPhotoUrl,
        storyPhotoUrl: editorial.storyPhotoUrl,
      };
      res.json(summary);
    } catch (e) {
      next(e);
    }
  });

  r.get('/favorites', (req: AuthedRequest, res) => {
    const ownerId = req.user?.id ?? 'guest';
    res.json(store.listFavorites(ownerId));
  });

  r.post('/favorites', (req: AuthedRequest, res) => {
    const ownerId = req.user?.id ?? 'guest';
    const fav = read(favoriteSchema, req.body);
    res.status(201).json(store.saveFavorite(ownerId, fav));
  });

  r.delete('/favorites/:placeId', (req: AuthedRequest, res) => {
    const ownerId = req.user?.id ?? 'guest';
    const placeId = read(z.string().min(1).max(120), req.params.placeId);
    const removed = store.removeFavorite(ownerId, placeId);
    res.json({ deleted: removed, placeId });
  });

  return r;
}
