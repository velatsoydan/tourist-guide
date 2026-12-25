import { createApp } from './app.ts';
import { DAILY_MODEL_CALLS, DB_PATH, googleMapsApiKey, googleTranslateApiKey, PORT, providerConfig } from './config.ts';
import { createTripStore } from './db.ts';
import { createProvider } from './llm/provider.ts';

const config = providerConfig();
const provider = config ? createProvider(config, DAILY_MODEL_CALLS) : null;
const store = createTripStore(DB_PATH);
createApp(provider, store).listen(PORT, () => {
  console.log(`Server ready on http://localhost:${PORT}`);
  console.log(config ? `AI: ${config.name}, ${config.model}` : 'AI: Rule-Based Fallback (no key in .env)');
  console.log(googleMapsApiKey() ? 'Places: Google Places API (New) + Geocoding API' : 'Places: OpenStreetMap Nominatim + Wikipedia/Wikimedia Commons');
  console.log(googleTranslateApiKey() ? 'Translation: Google Cloud Translation API v2 + SQLite cache' : 'Translation: Local i18n + SQLite cache');
  console.log(`SQLite: ${DB_PATH}`);
});
