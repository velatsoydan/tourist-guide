import { ExternalLink, Heart, MapPin, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { PlacesSource, RunMode } from '../../../shared/types.ts';
import { PlacePhoto } from '../components/PlacePhoto.tsx';
import { Button, IconButton, Notice } from '../components/ui.tsx';
import { cityTitle, money, niceDate } from '../lib/format.ts';
import { useApp } from '../state.tsx';

const MODE_LABELS: Record<RunMode, string> = {
  live: 'Live AI',
  demo: 'Rule-Based Fallback',
  fallback: 'Rule-Based Fallback',
};

const SOURCE_LABELS: Record<PlacesSource, string> = {
  google: 'Google Places',
  'osm-wiki': 'OSM + Wikipedia',
  curated: 'Local dataset',
};

export function SavedTrips() {
  const { trips, openTrip, removeTrip, offline, t, favorites, toggleFavorite } = useApp();
  const navigate = useNavigate();

  function open(id: string) {
    const found = trips.find((x) => x.id === id);
    if (!found) return;
    openTrip(found);
    navigate('/planner');
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-3xl font-bold text-ink">{t.saved.title}</h1>
          <p className="mt-1.5 max-w-[60ch] text-base text-soft">{t.saved.sub}</p>
        </div>
        <Button onClick={() => { openTrip(null); navigate('/planner'); }}>{t.saved.newTrip}</Button>
      </div>

      {offline && (
        <div className="mt-5">
          <Notice tone="warn">{t.status.offline}</Notice>
        </div>
      )}

      {trips.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-8 shadow-sm">
          <p className="text-lg font-semibold text-ink">{t.saved.empty}</p>
          <p className="mt-1 text-sm text-soft">{t.saved.emptySub}</p>
          <Button className="mt-4" onClick={() => navigate('/planner')}>{t.saved.goPlanner}</Button>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {trips.map((tr) => {
            const stops = tr.days.flatMap((d) => d.stops);
            const firstPhoto = stops.find((s) => s.photoUrl);
            const currency = tr.request.currency ?? 'EUR';
            const label = tr.cityLabel || cityTitle(tr.request.city);
            return (
              <li key={tr.id} className="grid gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md md:grid-cols-[136px_1fr_auto] md:items-center">
                <PlacePhoto
                  photoUrl={firstPhoto?.photoUrl}
                  name={firstPhoto?.name || label}
                  category={firstPhoto?.category || label}
                  className="h-24 w-full rounded-xl md:w-[136px]"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-ink">{label} — {tr.days.length === 1 ? '1 day' : `${tr.days.length} days`}</h2>
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tr.mode === 'live' ? 'border-teal-200 bg-teal-50 text-cobalt' : 'border-slate-200 bg-slate-50 text-ink'}`}>
                      {MODE_LABELS[tr.mode]}
                    </span>
                    {tr.placesSource && (
                      <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-soft">
                        {SOURCE_LABELS[tr.placesSource]}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-soft tabular-nums">
                    {niceDate(tr.request.startDate)} · {money(tr.totalCost, currency)} / {money(tr.request.budget, currency)} ({currency}) · {stops.length} stops
                  </p>
                  {stops.length > 0 && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-soft">
                      <MapPin size={14} className="shrink-0 text-cobalt" />
                      <span className="truncate">{stops.map((s) => s.name).join(' → ')}</span>
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button kind="plain" onClick={() => open(tr.id)}>{t.saved.openTrip}</Button>
                  <IconButton
                    label={`Delete ${label} trip`}
                    disabled={offline}
                    onClick={() => removeTrip(tr.id)}
                  >
                    <Trash2 size={18} />
                  </IconButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section className="mt-12">
        <h2 className="text-2xl font-bold text-ink">{t.saved.favoritesTitle}</h2>
        {favorites.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-soft">{t.saved.noFavorites}</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.map((fav) => (
              <div key={fav.id} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <PlacePhoto photoUrl={fav.photoUrl} name={fav.name} category={fav.category || fav.city} className="aspect-[16/9] w-full border-0 border-b border-slate-100" />
                <div className="flex items-center justify-between gap-2 p-3.5">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-ink">{fav.name}</h3>
                    <p className="truncate text-xs text-soft">{fav.city}{fav.category ? ` · ${fav.category}` : ''}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${fav.lat},${fav.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Directions to ${fav.name}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-soft hover:border-cobalt hover:text-cobalt"
                    >
                      <ExternalLink size={15} />
                    </a>
                    <button
                      type="button"
                      aria-label={`Remove ${fav.name} from favorites`}
                      onClick={() => void toggleFavorite({ placeId: fav.placeId, name: fav.name, lat: fav.lat, lng: fav.lng, arrive: 0, leave: 0, cost: 0, leg: null, fact: '', open: 0, close: 0, interests: [] }, fav.city)}
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-tulip hover:bg-rose-100"
                    >
                      <Heart size={15} className="fill-current" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
