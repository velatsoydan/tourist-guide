import { useEffect, useState } from 'react';
import { CITIES, INTERESTS, type City, type HostMatch, type Interest } from '../../../shared/types.ts';
import { GuideCard, GUIDE_TINTS } from '../components/GuideCard.tsx';
import { Button, Choice, Notice, Segments } from '../components/ui.tsx';
import { get } from '../lib/api.ts';
import { INTEREST_NAMES, niceDate, shiftDate } from '../lib/format.ts';
import { loadHostActions, saveHostActions, type HostActions } from '../lib/storage.ts';
import { useApp } from '../state.tsx';

const LANGUAGES = ['English', 'Turkish', 'German', 'Spanish', 'French', 'Arabic', 'Italian'];

export function pilotGuideCity(raw: string): 'istanbul' | 'izmir' | null {
  const key = raw.trim().toLowerCase().replace(/ı/g, 'i').replace(/İ/gi, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (key === 'istanbul') return 'istanbul';
  if (key === 'izmir') return 'izmir';
  return null;
}

export function Locals() {
  const { form, setForm, offline } = useApp();
  const [languages, setLanguages] = useState(['English']);
  const [kind, setKind] = useState<'all' | 'host' | 'traveler'>('host');
  const [list, setList] = useState<HostMatch[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [actions, setActions] = useState<HostActions>(loadHostActions);
  const [asking, setAsking] = useState<string | null>(null);

  const hostCity = pilotGuideCity(form.city);
  const path = hostCity
    ? `/hosts?${new URLSearchParams({ city: hostCity, startDate: form.startDate, days: String(form.days), interests: form.interests.join(','), languages: languages.join(',') })}`
    : null;

  useEffect(() => {
    setActions(loadHostActions());
  }, []);

  useEffect(() => {
    let live = true;
    if (!path || !form.interests.length) { setList([]); setSaved(false); setError(''); return; }
    get<HostMatch[]>(path)
      .then((r) => { if (live) { setList(r.data); setSaved(r.saved); setError(''); } })
      .catch((e: Error) => { if (live) { setList(null); setError(e.message); } });
    return () => { live = false; };
  }, [path, offline, form.interests.length]);

  const change = (a: HostActions) => { setActions(a); saveHostActions(a); };
  const toggle = (i: Interest) => setForm({ ...form, interests: form.interests.includes(i) ? form.interests.filter((x) => x !== i) : [...form.interests, i] });
  const shown = list?.filter((m) => !actions.blocked.includes(m.host.id) && (kind === 'all' || m.host.kind === kind));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-6">
      <h1 className="text-[2.1rem] leading-[1.08]">Local Guides</h1>
      <p className="mt-3 max-w-[60ch] text-lg text-soft">
        People who share your interests and are free {form.days === 1 ? `on ${niceDate(form.startDate)}` : `between ${niceDate(form.startDate)} and ${niceDate(shiftDate(form.startDate, form.days - 1))}`}.
      </p>

      {!hostCity ? (
        <div className="mt-8 max-w-2xl rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <Notice>Sample guides are available only for Istanbul and Izmir.</Notice>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => setForm({ ...form, city: 'Istanbul' })}>Istanbul</Button>
            <Button kind="plain" onClick={() => setForm({ ...form, city: 'Izmir' })}>Izmir</Button>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[260px_1fr]">
          <div className="space-y-6">
            <Segments<City> label="City" value={hostCity} options={Object.entries(CITIES) as [City, string][]} onChange={(city) => setForm({ ...form, city: CITIES[city as keyof typeof CITIES] ?? city })} />
            <Segments label="Kind of person" value={kind} options={[['host', 'Hosts'], ['traveler', 'Travelers'], ['all', 'All']]} onChange={setKind} />
            <div>
              <h2 className="mb-2 font-sans text-base font-semibold tracking-normal">Interests</h2>
              <div className="flex flex-wrap gap-2">{INTERESTS.map((i) => <Choice key={i} on={form.interests.includes(i)} onClick={() => toggle(i)}>{INTEREST_NAMES[i]}</Choice>)}</div>
            </div>
            <div>
              <h2 className="mb-2 font-sans text-base font-semibold tracking-normal">Languages you speak</h2>
              <div className="flex flex-wrap gap-2">{LANGUAGES.map((l) => <Choice key={l} on={languages.includes(l)} onClick={() => setLanguages(languages.includes(l) ? languages.filter((x) => x !== l) : [...languages, l])}>{l}</Choice>)}</div>
            </div>
            {actions.blocked.length > 0 && (
              <button type="button" onClick={() => change({ ...actions, blocked: [] })} className="min-h-11 text-cobalt underline underline-offset-4">
                Show {actions.blocked.length} hidden {actions.blocked.length === 1 ? 'person' : 'people'} again
              </button>
            )}
          </div>
          <div>
            <Notice>These people are invented for the prototype. Requests stay on your device and nobody receives them.</Notice>
            {saved && <p className="mt-3 text-soft">This is the list saved on your device.</p>}
            {error && <div className="mt-4"><Notice tone="bad">{error}</Notice></div>}
            {shown?.length === 0 && <p className="mt-6 text-lg">Nobody fits these filters. Add an interest or choose other days in the planner.</p>}
            <ul className="mt-4">
              {shown?.map((m, i) => (
                <GuideCard
                  key={m.host.id}
                  match={m}
                  tint={GUIDE_TINTS[i % GUIDE_TINTS.length]!}
                  request={actions.requests[m.host.id]}
                  open={asking === m.host.id}
                  onOpen={() => setAsking(asking === m.host.id ? null : m.host.id)}
                  onSend={(text) => { change({ ...actions, requests: { ...actions.requests, [m.host.id]: text } }); setAsking(null); }}
                  onCancel={() => { const { [m.host.id]: _, ...rest } = actions.requests; change({ ...actions, requests: rest }); }}
                  onHide={() => change({ ...actions, blocked: [...actions.blocked, m.host.id] })}
                />
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
