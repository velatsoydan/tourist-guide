import { CheckSquare, Plus, RefreshCw, Square, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ChecklistItem, TranslateResponse, Trip, WeatherDay } from '../../../shared/types.ts';
import { get, post, put } from '../lib/api.ts';
import { useApp } from '../state.tsx';

function buildSmartChecklist(trip: Trip, weather: WeatherDay[]): ChecklistItem[] {
  const days = trip.days.length;
  const items: ChecklistItem[] = [
    { id: 'id-docs', label: 'Passport / ID & travel insurance', category: 'essentials', checked: false },
    { id: 'cards', label: 'Payment cards & local transit card', category: 'essentials', checked: false },
    { id: 'shoes', label: 'Comfortable walking shoes', category: 'clothing', checked: false, reason: `${days}-day walking itinerary` },
    { id: 'outfits', label: `${days + 1} breathable daytime outfits`, category: 'clothing', checked: false },
    { id: 'powerbank', label: 'Phone charger & portable power bank', category: 'tech', checked: false },
    { id: 'adapter', label: 'Universal travel power adapter', category: 'tech', checked: false },
    { id: 'bottle', label: 'Refillable water bottle', category: 'essentials', checked: false },
  ];

  const maxTemp = weather.length ? Math.max(...weather.map((w) => w.tempMax)) : null;
  const minTemp = weather.length ? Math.min(...weather.map((w) => w.tempMin)) : null;
  const maxRain = weather.length ? Math.max(...weather.map((w) => w.precipProb)) : 0;
  const hasSnow = weather.some((w) => w.condition === 'snow');
  const hasRain = maxRain >= 35 || weather.some((w) => w.condition === 'rain' || w.condition === 'storm');

  if (hasRain) {
    items.push({ id: 'umbrella', label: 'Compact umbrella & waterproof jacket', category: 'weather', checked: false, reason: `Rain risk up to ${maxRain}%` });
  }
  if (maxTemp !== null && maxTemp >= 23) {
    items.push({ id: 'sun', label: 'Sunscreen, sunglasses & sun hat', category: 'weather', checked: false, reason: `Forecast highs up to ${maxTemp}°C` });
  }
  if (minTemp !== null && minTemp <= 12) {
    items.push({ id: 'warm', label: 'Warm jacket, knit layer & scarf', category: 'weather', checked: false, reason: `Evening lows down to ${minTemp}°C` });
  }
  if (hasSnow) {
    items.push({ id: 'snow', label: 'Waterproof boots & warm gloves', category: 'weather', checked: false, reason: 'Snow in forecast' });
  }
  return items;
}

export function PackingChecklist({ trip, weather }: { trip: Trip; weather: WeatherDay[] }) {
  const { t, offline, language } = useApp();
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [translatedLabels, setTranslatedLabels] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!items.length || offline || language === 'en') {
      setTranslatedLabels({});
      return;
    }
    let mounted = true;
    post<TranslateResponse>('/translate', { texts: items.map((i) => i.label), targetLang: language })
      .then((res) => {
        if (!mounted) return;
        const map: Record<string, string> = {};
        items.forEach((item, idx) => { map[item.id] = res.translations[idx] ?? item.label; });
        setTranslatedLabels(map);
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, [items, language, offline]);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    get<{ items: ChecklistItem[] | null }>(`/trips/${encodeURIComponent(trip.id)}/checklist`)
      .then((r) => {
        if (!active) return;
        if (r.data.items && r.data.items.length > 0) {
          setItems(r.data.items);
        } else {
          const generated = buildSmartChecklist(trip, weather);
          setItems(generated);
          if (!offline) void put(`/trips/${encodeURIComponent(trip.id)}/checklist`, { items: generated }).catch(() => {});
        }
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setItems(buildSmartChecklist(trip, weather));
        setLoaded(true);
      });
    return () => { active = false; };
  }, [trip.id, weather.length]);

  function save(next: ChecklistItem[]) {
    setItems(next);
    if (!offline) void put(`/trips/${encodeURIComponent(trip.id)}/checklist`, { items: next }).catch(() => {});
  }

  function addCustom(e: React.FormEvent) {
    e.preventDefault();
    const label = draft.trim();
    if (!label) return;
    save([...items, { id: `custom-${Date.now()}`, label, category: 'custom', checked: false }]);
    setDraft('');
  }

  const doneCount = items.filter((i) => i.checked).length;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-xl font-bold text-ink">{t.planner.checklistTitle}</h2>
          <p className="mt-1 text-sm text-soft">{t.planner.checklistSub}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-cobalt tabular-nums">
            {doneCount} / {items.length} {t.planner.completedOf}
          </span>
          <button
            type="button"
            onClick={() => save(buildSmartChecklist(trip, weather))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-soft transition hover:border-cobalt hover:text-cobalt"
          >
            <RefreshCw size={13} />
            {t.planner.resetChecklist}
          </button>
        </div>
      </div>

      {loaded && (
        <ul className="mt-4 divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
              <button
                type="button"
                onClick={() => save(items.map((x) => (x.id === item.id ? { ...x, checked: !x.checked } : x)))}
                className="flex min-w-0 flex-1 items-start gap-3 text-left"
              >
                {item.checked ? <CheckSquare size={19} className="mt-0.5 shrink-0 text-cobalt" /> : <Square size={19} className="mt-0.5 shrink-0 text-slate-400" />}
                <span className="min-w-0">
                  <span className={`block text-sm font-medium ${item.checked ? 'text-slate-400 line-through' : 'text-ink'}`}>{translatedLabels[item.id] ?? item.label}</span>
                  {item.reason && <span className="block text-xs text-cobalt">{item.reason}</span>}
                </span>
              </button>
              <button
                type="button"
                aria-label={`Remove ${item.label}`}
                onClick={() => save(items.filter((x) => x.id !== item.id))}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-tulip"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={addCustom} className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
        <input
          type="text"
          maxLength={140}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t.planner.addItemPlaceholder}
          className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-ink placeholder:text-slate-400 focus:border-cobalt focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-cobalt px-4 text-sm font-semibold text-white transition hover:bg-cobalt-deep"
        >
          <Plus size={16} />
          {t.planner.addItem}
        </button>
      </form>
    </section>
  );
}
