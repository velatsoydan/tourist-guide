import { Minus, Plus, Trash2 } from 'lucide-react';
import { CURRENCIES, CURRENCY_RATES, INTERESTS, type Currency, type Interest, type Pace } from '../../../shared/types.ts';
import { cityTitle, INTEREST_NAMES, localDate, money, niceDate } from '../lib/format.ts';
import { useApp } from '../state.tsx';
import { Button, Choice, IconButton, Notice, Segments } from './ui.tsx';

const SUGGESTED_CITIES = ['Istanbul', 'Rome', 'Tokyo', 'Cappadocia', 'Şanlıurfa', 'Barcelona'];
const NOTES = [
  'My grandmother is with me and she cannot walk far.',
  'We like to sleep in, so start after 10.',
  'We prefer local food and scenic views.',
];
const label = 'mb-2 block font-semibold';
const input = 'min-h-11 w-full rounded-md border border-line bg-white px-3 hover:border-cobalt';

export function TripForm() {
  const { form, setForm, start, run, offline, trips, openTrip, removeTrip, t } = useApp();
  const currency: Currency = form.currency ?? 'EUR';
  const set = (part: Partial<typeof form>) => setForm({ ...form, ...part });
  const toggle = (i: Interest) => set({ interests: form.interests.includes(i) ? form.interests.filter((x) => x !== i) : [...form.interests, i] });
  const changeCurrency = (next: Currency) => {
    const eurEquivalent = Number.isNaN(form.budget) ? 80 : form.budget / CURRENCY_RATES[currency];
    set({ currency: next, budget: Math.round(eurEquivalent * CURRENCY_RATES[next]) });
  };
  const today = localDate(new Date());

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink">{t.planner.heading}</h1>
      <p className="mt-2 max-w-[48ch] text-sm text-soft">{t.planner.sub}</p>

      {trips.length > 0 && (
        <section aria-label="Saved trips" className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3">
          {trips.slice(0, 3).map((tr) => (
            <div key={tr.id} className="flex items-center border-b border-slate-200/70 last:border-0">
              <button type="button" onClick={() => openTrip(tr)} className="min-h-11 flex-1 py-2 text-left text-sm hover:text-cobalt">
                <span className="font-semibold">{tr.cityLabel || cityTitle(tr.request.city)}, {niceDate(tr.request.startDate)}</span>
                <span className="text-soft"> · {tr.days.length === 1 ? '1 day' : `${tr.days.length} days`}, {money(tr.totalCost, tr.request.currency)}</span>
              </button>
              <IconButton label={`Delete ${tr.cityLabel || tr.request.city}`} onClick={() => removeTrip(tr.id)}><Trash2 size={16} /></IconButton>
            </div>
          ))}
        </section>
      )}

      <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); void start(); }}>
        <div>
          <label htmlFor="city" className={label}>{t.planner.city}</label>
          <input
            id="city"
            type="text"
            required
            minLength={2}
            maxLength={100}
            value={form.city}
            onChange={(e) => set({ city: e.target.value })}
            placeholder="Istanbul, Rome, Tokyo, Cappadocia, Şanlıurfa, Barcelona..."
            className={`${input} placeholder:text-soft`}
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUGGESTED_CITIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => set({ city: c })}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${form.city.trim().toLowerCase() === c.toLowerCase() ? 'border-cobalt bg-teal-50 text-cobalt' : 'border-slate-200 bg-white text-soft hover:border-cobalt hover:text-cobalt'}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="start" className={label}>{t.planner.firstDay}</label>
            <input id="start" type="date" required min={today} value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} className={input} />
          </div>
          <div>
            <span id="days" className={label}>{t.planner.days}</span>
            <div role="group" aria-labelledby="days" className="flex items-center justify-between rounded-md border border-line bg-white">
              <IconButton label="One day less" disabled={form.days === 1} onClick={() => set({ days: form.days - 1 })}><Minus size={18} /></IconButton>
              <span aria-live="polite" className="font-semibold tabular-nums">{form.days}</span>
              <IconButton label="One day more" disabled={form.days === 5} onClick={() => set({ days: form.days + 1 })}><Plus size={18} /></IconButton>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-[1fr_160px] gap-3">
          <div>
            <label htmlFor="budget" className={label}>{t.planner.budget}</label>
            <input id="budget" type="number" inputMode="numeric" min={0} max={5000000} required value={Number.isNaN(form.budget) ? '' : form.budget} onChange={(e) => set({ budget: e.target.valueAsNumber })} className={input} />
          </div>
          <div>
            <span className={label}>{t.planner.currency}</span>
            <Segments<Currency> label={t.planner.currency} value={currency} options={CURRENCIES.map((c) => [c, c])} onChange={changeCurrency} />
          </div>
        </div>
        <div>
          <span id="interests" className={label}>{t.planner.interests}</span>
          <div role="group" aria-labelledby="interests" className="flex flex-wrap gap-2">{INTERESTS.map((i) => <Choice key={i} on={form.interests.includes(i)} onClick={() => toggle(i)}>{INTEREST_NAMES[i]}</Choice>)}</div>
        </div>
        <div>
          <span className={label}>{t.planner.pace}</span>
          <Segments<Pace> label={t.planner.pace} value={form.pace} options={[['relaxed', 'Relaxed'], ['normal', 'Normal'], ['busy', 'Busy']]} onChange={(pace) => set({ pace })} />
        </div>
        <div>
          <label htmlFor="note" className={label}>{t.planner.note}</label>
          <textarea id="note" rows={3} maxLength={500} value={form.note} onChange={(e) => set({ note: e.target.value })} placeholder={t.planner.notePlaceholder} className={`${input} py-2 placeholder:text-soft`} />
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {NOTES.filter((n) => !form.note.includes(n)).map((n) => (
              <button key={n} type="button" onClick={() => set({ note: `${form.note} ${n}`.trim() })} className="py-1 text-left text-xs font-medium text-cobalt underline decoration-slate-300 underline-offset-4 hover:decoration-cobalt">{n}</button>
            ))}
          </div>
        </div>
        {run.status === 'error' && <Notice tone="bad">{run.error}</Notice>}
        {offline && <Notice tone="warn">{t.status.offline}</Notice>}
        <Button type="submit" disabled={offline || form.city.trim().length < 2 || !form.interests.length || Number.isNaN(form.budget)} className="w-full rounded-xl text-base">{t.planner.createBtn}</Button>
      </form>
    </div>
  );
}
