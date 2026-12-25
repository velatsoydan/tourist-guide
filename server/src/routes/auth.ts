import { Router } from 'express';
import { z } from 'zod';
import { CURRENCIES, LANGUAGES } from '../../../shared/types.ts';
import { hashPassword, signToken, verifyPassword, type AuthedRequest } from '../auth.ts';
import type { TripStore } from '../db.ts';
import { read } from './input.ts';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(120),
  preferredCurrency: z.enum(CURRENCIES).optional().default('EUR'),
  preferredLanguage: z.enum(LANGUAGES).optional().default('en'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const prefsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferredCurrency: z.enum(CURRENCIES).optional(),
  preferredLanguage: z.enum(LANGUAGES).optional(),
});

export function authRoutes(store: TripStore) {
  const r = Router();

  r.post('/register', (req, res) => {
    const input = read(registerSchema, req.body);
    if (store.findUserByEmail(input.email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const user = store.createUser({
      name: input.name,
      email: input.email,
      passwordHash: hashPassword(input.password),
      preferredCurrency: input.preferredCurrency,
      preferredLanguage: input.preferredLanguage,
    });
    res.status(201).json({ token: signToken(user.id), user });
  });

  r.post('/login', (req, res) => {
    const input = read(loginSchema, req.body);
    const found = store.findUserByEmail(input.email);
    if (!found || !verifyPassword(input.password, found.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const { passwordHash: _, ...user } = found;
    res.json({ token: signToken(user.id), user });
  });

  r.post('/demo', (_req, res) => {
    const user = store.getDemoUser();
    res.json({ token: signToken(user.id), user });
  });

  r.get('/me', (req: AuthedRequest, res) => {
    if (!req.user) {
      res.status(401).json({ error: 'Not signed in.' });
      return;
    }
    res.json({ user: req.user });
  });

  r.patch('/preferences', (req: AuthedRequest, res) => {
    if (!req.user) {
      res.status(401).json({ error: 'Sign in to update preferences.' });
      return;
    }
    const prefs = read(prefsSchema, req.body);
    const updated = store.updateUserPreferences(req.user.id, prefs);
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: updated });
  });

  return r;
}
