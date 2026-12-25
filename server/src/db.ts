import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ChecklistItem, Currency, FavoritePlace, Language, Trip, UserProfile } from '../../shared/types.ts';
import { hashPassword } from './auth.ts';

export const DEMO_EMAIL = 'demo@touristguide.app';
export const DEMO_NAME = 'Demo Traveler';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  preferredCurrency: Currency;
  preferredLanguage: Language;
  createdAt: string;
}

export interface TripStore {
  list(userId?: string | null): Trip[];
  save(trip: Trip, userId?: string | null): Trip;
  remove(id: string, userId?: string | null): boolean;
  createUser(input: { name: string; email: string; passwordHash: string; preferredCurrency?: Currency; preferredLanguage?: Language }): UserProfile;
  findUserByEmail(email: string): UserRow | null;
  findUserById(id: string): UserProfile | null;
  updateUserPreferences(id: string, prefs: { name?: string; preferredCurrency?: Currency; preferredLanguage?: Language }): UserProfile | null;
  getDemoUser(): UserProfile;
  listFavorites(ownerId: string): FavoritePlace[];
  saveFavorite(ownerId: string, fav: Omit<FavoritePlace, 'id' | 'createdAt'>): FavoritePlace;
  removeFavorite(ownerId: string, placeId: string): boolean;
  getChecklist(tripId: string): ChecklistItem[] | null;
  saveChecklist(tripId: string, userId: string | null, items: ChecklistItem[]): ChecklistItem[];
  getCachedTranslation(sourceHash: string, targetLang: string): string | null;
  saveCachedTranslation(sourceHash: string, targetLang: string, translatedText: string): void;
  incrementAgentRuns(): number;
  getAgentRuns(): number;
  close(): void;
}

function toProfile(row: any): UserProfile {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    preferredCurrency: (row.preferred_currency as Currency) || 'EUR',
    preferredLanguage: (row.preferred_language as Language) || 'en',
    createdAt: String(row.created_at),
  };
}

export function createTripStore(dbPath: string): TripStore {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      created_at TEXT NOT NULL,
      city TEXT NOT NULL,
      start_date TEXT NOT NULL,
      days_count INTEGER NOT NULL,
      total_cost INTEGER NOT NULL,
      mode TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      preferred_currency TEXT NOT NULL DEFAULT 'EUR',
      preferred_language TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS favorites (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      place_id TEXT NOT NULL,
      city TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT,
      photo_url TEXT,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, place_id)
    );
    CREATE TABLE IF NOT EXISTS checklists (
      trip_id TEXT PRIMARY KEY,
      user_id TEXT,
      items TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS metrics (
      key TEXT PRIMARY KEY,
      value INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS translations_cache (
      source_hash TEXT NOT NULL,
      target_lang TEXT NOT NULL,
      translated_text TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (source_hash, target_lang)
    );
  `);

  const tripCols = db.prepare('PRAGMA table_info(trips)').all() as { name: string }[];
  if (!tripCols.some((c) => c.name === 'user_id')) {
    db.exec('ALTER TABLE trips ADD COLUMN user_id TEXT');
  }

  db.prepare('INSERT OR IGNORE INTO metrics (key, value) VALUES (?, ?)').run('agent_runs', 0);

  const listAllStmt = db.prepare('SELECT payload FROM trips WHERE user_id IS NULL ORDER BY created_at DESC LIMIT 50');
  const listUserStmt = db.prepare('SELECT payload FROM trips WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 50');
  const saveTripStmt = db.prepare(`
    INSERT OR REPLACE INTO trips (id, user_id, created_at, city, start_date, days_count, total_cost, mode, payload)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const deleteTripAnyStmt = db.prepare('DELETE FROM trips WHERE id = ?');
  const deleteTripUserStmt = db.prepare('DELETE FROM trips WHERE id = ? AND (user_id = ? OR user_id IS NULL)');

  const insertUserStmt = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, preferred_currency, preferred_language, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const findEmailStmt = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)');
  const findIdStmt = db.prepare('SELECT * FROM users WHERE id = ?');
  const updatePrefsStmt = db.prepare(`
    UPDATE users SET name = ?, preferred_currency = ?, preferred_language = ? WHERE id = ?
  `);

  const listFavStmt = db.prepare('SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC LIMIT 100');
  const saveFavStmt = db.prepare(`
    INSERT OR REPLACE INTO favorites (id, user_id, place_id, city, name, category, photo_url, lat, lng, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const delFavStmt = db.prepare('DELETE FROM favorites WHERE user_id = ? AND place_id = ?');

  const getChecklistStmt = db.prepare('SELECT items FROM checklists WHERE trip_id = ?');
  const saveChecklistStmt = db.prepare(`
    INSERT OR REPLACE INTO checklists (trip_id, user_id, items, updated_at)
    VALUES (?, ?, ?, ?)
  `);

  const incMetricStmt = db.prepare('UPDATE metrics SET value = value + 1 WHERE key = ?');
  const getMetricStmt = db.prepare('SELECT value FROM metrics WHERE key = ?');
  const getTransStmt = db.prepare('SELECT translated_text FROM translations_cache WHERE source_hash = ? AND target_lang = ?');
  const saveTransStmt = db.prepare(`
    INSERT OR REPLACE INTO translations_cache (source_hash, target_lang, translated_text, created_at)
    VALUES (?, ?, ?, ?)
  `);

  const existingDemo = findEmailStmt.get(DEMO_EMAIL) as any;
  if (!existingDemo) {
    insertUserStmt.run(
      'demo-user',
      DEMO_NAME,
      DEMO_EMAIL,
      hashPassword('Demo1234!'),
      'EUR',
      'en',
      new Date().toISOString(),
    );
  }

  return {
    list(userId?: string | null) {
      const rows = (userId ? listUserStmt.all(userId) : listAllStmt.all()) as { payload: string }[];
      return rows.map((row) => JSON.parse(row.payload) as Trip);
    },
    save(trip: Trip, userId?: string | null) {
      saveTripStmt.run(
        trip.id,
        userId ?? null,
        trip.createdAt,
        trip.cityLabel || trip.request.city,
        trip.request.startDate,
        trip.days.length,
        trip.totalCost,
        trip.mode,
        JSON.stringify(trip),
      );
      return trip;
    },
    remove(id: string, userId?: string | null) {
      const result = userId ? deleteTripUserStmt.run(id, userId) : deleteTripAnyStmt.run(id);
      return Number(result.changes) > 0;
    },
    createUser(input) {
      const id = randomUUID();
      const createdAt = new Date().toISOString();
      const currency = input.preferredCurrency ?? 'EUR';
      const language = input.preferredLanguage ?? 'en';
      insertUserStmt.run(id, input.name.trim(), input.email.trim().toLowerCase(), input.passwordHash, currency, language, createdAt);
      return { id, name: input.name.trim(), email: input.email.trim().toLowerCase(), preferredCurrency: currency, preferredLanguage: language, createdAt };
    },
    findUserByEmail(email: string) {
      const row = findEmailStmt.get(email.trim().toLowerCase()) as any;
      if (!row) return null;
      return { ...toProfile(row), passwordHash: String(row.password_hash) };
    },
    findUserById(id: string) {
      const row = findIdStmt.get(id) as any;
      return row ? toProfile(row) : null;
    },
    updateUserPreferences(id, prefs) {
      const current = findIdStmt.get(id) as any;
      if (!current) return null;
      const name = prefs.name?.trim() || String(current.name);
      const currency = prefs.preferredCurrency ?? (current.preferred_currency as Currency);
      const language = prefs.preferredLanguage ?? (current.preferred_language as Language);
      updatePrefsStmt.run(name, currency, language, id);
      return toProfile(findIdStmt.get(id));
    },
    getDemoUser() {
      const row = findEmailStmt.get(DEMO_EMAIL) as any;
      return toProfile(row);
    },
    listFavorites(ownerId: string) {
      const rows = listFavStmt.all(ownerId) as any[];
      return rows.map((r) => ({
        id: String(r.id),
        placeId: String(r.place_id),
        city: String(r.city),
        name: String(r.name),
        category: r.category ? String(r.category) : null,
        photoUrl: r.photo_url ? String(r.photo_url) : null,
        lat: Number(r.lat),
        lng: Number(r.lng),
        createdAt: String(r.created_at),
      }));
    },
    saveFavorite(ownerId, fav) {
      const id = `${ownerId}:${fav.placeId}`;
      const createdAt = new Date().toISOString();
      saveFavStmt.run(id, ownerId, fav.placeId, fav.city, fav.name, fav.category ?? null, fav.photoUrl ?? null, fav.lat, fav.lng, createdAt);
      return { id, ...fav, createdAt };
    },
    removeFavorite(ownerId: string, placeId: string) {
      const result = delFavStmt.run(ownerId, placeId);
      return Number(result.changes) > 0;
    },
    getChecklist(tripId: string) {
      const row = getChecklistStmt.get(tripId) as { items: string } | undefined;
      return row ? (JSON.parse(row.items) as ChecklistItem[]) : null;
    },
    saveChecklist(tripId: string, userId: string | null, items: ChecklistItem[]) {
      saveChecklistStmt.run(tripId, userId, JSON.stringify(items), new Date().toISOString());
      return items;
    },
    getCachedTranslation(sourceHash: string, targetLang: string) {
      const row = getTransStmt.get(sourceHash, targetLang) as { translated_text: string } | undefined;
      return row ? String(row.translated_text) : null;
    },
    saveCachedTranslation(sourceHash: string, targetLang: string, translatedText: string) {
      saveTransStmt.run(sourceHash, targetLang, translatedText, new Date().toISOString());
    },
    incrementAgentRuns() {
      incMetricStmt.run('agent_runs');
      const row = getMetricStmt.get('agent_runs') as { value: number } | undefined;
      return row?.value ?? 0;
    },
    getAgentRuns() {
      const row = getMetricStmt.get('agent_runs') as { value: number } | undefined;
      return row?.value ?? 0;
    },
    close() {
      db.close();
    },
  };
}
