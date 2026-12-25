import compression from 'compression';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Health } from '../../shared/types.ts';
import { attachUser } from './auth.ts';
import { DB_PATH, googleMapsApiKey, googleTranslateApiKey } from './config.ts';
import { createTripStore, type TripStore } from './db.ts';
import type { Provider } from './llm/provider.ts';
import { authRoutes } from './routes/auth.ts';
import { extrasRoutes } from './routes/extras.ts';
import { hostRoutes } from './routes/hosts.ts';
import { BadInput } from './routes/input.ts';
import { labRoutes } from './routes/lab.ts';
import { landmarkRoutes } from './routes/landmarks.ts';
import { placesRoutes } from './routes/places.ts';
import { translateRoutes } from './routes/translate.ts';
import { tripRoutes } from './routes/trips.ts';

const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp(provider: Provider | null, store: TripStore = createTripStore(process.env.VITEST ? ':memory:' : DB_PATH)) {
  const app = express();
  const active = () => (provider && provider.callsLeft() > 0 ? provider : null);
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(compression());

  const api = express.Router();
  api.use(express.json({ limit: '7mb' }));
  api.use(rateLimit({ windowMs: 60_000, limit: 240, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Wait a minute and try again.' } }));
  api.use(attachUser(store));
  api.get('/health', (_req, res) => {
    const health: Health = {
      mode: active() ? 'live' : 'demo',
      provider: provider?.name ?? null,
      model: provider?.model ?? null,
      liveRunsLeft: provider?.callsLeft() ?? 0,
      placesSource: googleMapsApiKey() ? 'google' : 'osm-wiki',
      translationSource: googleTranslateApiKey() ? 'google' : 'local',
    };
    res.json(health);
  });
  api.use('/auth', authRoutes(store));
  api.use('/places', placesRoutes());
  api.use('/translate', translateRoutes(store));
  api.use('/trips', tripRoutes(active, store));
  api.use('/hosts', hostRoutes);
  api.use('/landmarks', landmarkRoutes(active));
  api.use('/lab', labRoutes(active));
  api.use('/', extrasRoutes(store));
  api.use((_req, res) => { res.status(404).json({ error: 'This address does not exist.' }); });
  app.use('/api', api);

  if (existsSync(dist)) {
    app.use(express.static(dist, { index: false, setHeaders: (res, path) => { res.setHeader('cache-control', path.includes(`${'assets'}`) ? 'public, max-age=31536000, immutable' : 'no-cache'); } }));
    app.get('/{*path}', (_req, res) => { res.setHeader('cache-control', 'no-cache'); res.sendFile(join(dist, 'index.html')); });
  }

  app.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) return next(err);
    if (err instanceof BadInput) return void res.status(400).json({ error: err.message });
    if (err.status && err.status < 500) return void res.status(err.status).json({ error: 'The request could not be read.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server.' });
  });
  return app;
}
