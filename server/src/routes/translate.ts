import { Router } from 'express';
import { z } from 'zod';
import { LANGUAGES } from '../../../shared/types.ts';
import type { TripStore } from '../db.ts';
import { translateTexts } from '../services/translateService.ts';
import { read } from './input.ts';

const translateBody = z.object({
  text: z.string().max(2000).optional(),
  texts: z.array(z.string().max(2000)).max(60).optional(),
  targetLang: z.enum(LANGUAGES),
}).refine((v) => typeof v.text === 'string' || (Array.isArray(v.texts) && v.texts.length > 0), {
  message: 'Provide text or texts to translate',
});

export function translateRoutes(store: TripStore) {
  return Router().post('/', async (req, res, next) => {
    try {
      const input = read(translateBody, req.body);
      const list = input.texts ?? [input.text!];
      res.json(await translateTexts(store, list, input.targetLang));
    } catch (e) {
      next(e);
    }
  });
}
