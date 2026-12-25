import { Router } from 'express';
import { z } from 'zod';
import { HOSTS } from '../data/hosts.ts';
import { sameCity } from '../data/places.ts';
import { matchHosts } from '../tools/matching.ts';
import { read, tripRequest } from './input.ts';

const list = z.string().default('').transform((v) => v.split(',').filter(Boolean));
const query = z.object({ city: tripRequest.shape.city, startDate: tripRequest.shape.startDate, days: z.coerce.number().int().min(1).max(5), interests: list.pipe(tripRequest.shape.interests), languages: list });

export const hostRoutes = Router().get('/', (req, res) => {
  const q = read(query, req.query);
  res.json(matchHosts(q, HOSTS.filter((h) => sameCity(h.city, q.city))));
});
