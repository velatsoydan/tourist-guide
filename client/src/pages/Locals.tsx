import { useEffect, useState } from 'react';
import { CITIES, INTERESTS, type City, type HostMatch, type Interest } from '../../../shared/types.ts';
import { get } from '../lib/api.ts';
import { INTEREST_NAMES, listText, niceDate, shiftDate } from '../lib/format.ts';
import { loadHostActions, saveHostActions, type HostActions } from '../lib/storage.ts';
import { useApp } from '../state.tsx';
import { Button, Choice, Notice, Segments } from '../components/ui.tsx';

const LANGUAGES = ['English', 'Turkish', 'German', 'Spanish', 'French', 'Arabic', 'Italian'];
const TINTS = ['#20419a', '#0b7a7a', '#b92f27', '#7a4a9e', '#8a5a00'];

export function Locals() {
  const { form, setForm, offline } = useApp();
  const [languages, setLanguages] = useState(['English']);
  const [kind, setKind] = useState<'all' | 'host' | 'traveler'>('all');
  const [list, setList] = useState<HostMatch[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [actions, setActions] = useState<HostActions>(loadHostActions);
  const [asking, setAsking] = useState<string | null>(null);
  const hostCity = form.city.trim().toLowerCase() === 'izmir' ? 'izmir' : 'istanbul';
  const path = `/hosts?${new URLSearchParams({ city: hostCity, startDate: form.startDate, days: String(form.days), interests: form.interests.join(','), languages: languages.join(',') })}`;

  useEffect(() => {
    let live = true;
    if (!form.interests.length) { setList([]); return; }
    get<HostMatch[]>(path).then((r) => { if (live) { setList(r.data); setSaved(r.saved); setError(''); } }).catch((e: Error) => { if (live) { setList(null); setError(e.message); } });
    return () => { live = false; };
  }, [path, offline]);

  const change = (a: HostActions) => { setActions(a); saveHostActions(a); };
  const toggle = (i: Interest) => setForm({ ...form, interests: form.interests.includes(i) ? form.interests.filter((x) => x !== i) : [...form.interests, i] });
  const shown = list?.filter((m) => !actions.blocked.includes(m.host.id) && (kind === 'all' || m.host.kind === kind));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-6">
      <h1 className="text-[2.1rem] leading-[1.08]">Travel like a local</h1>
      <p className="mt-3 max-w-[60ch] text-lg text-soft">People who share your interests and are free {form.days === 1 ? `on ${niceDate(form.startDate)}` : `between ${niceDate(form.startDate)} and ${niceDate(shiftDate(form.startDate, form.days - 1))}`}.</p>
      <div className="mt-8 grid gap-10 lg:grid-cols-[260px_1fr]">
        <div className="space-y-6">
          <Segments<City> label="Pilot host city" value={hostCity} options={Object.entries(CITIES) as [City, string][]} onChange={(city) => setForm({ ...form, city: CITIES[city as keyof typeof CITIES] ?? city })} />
          <Segments label="Kind of person" value={kind} options={[['all', 'All'], ['host', 'Hosts'], ['traveler', 'Travelers']]} onChange={setKind} />
          <div><h2 className="mb-2 font-sans text-base font-semibold tracking-normal">Interests</h2><div className="flex flex-wrap gap-2">{INTERESTS.map((i) => <Choice key={i} on={form.interests.includes(i)} onClick={() => toggle(i)}>{INTEREST_NAMES[i]}</Choice>)}</div></div>
          <div><h2 className="mb-2 font-sans text-base font-semibold tracking-normal">Languages you speak</h2><div className="flex flex-wrap gap-2">{LANGUAGES.map((l) => <Choice key={l} on={languages.includes(l)} onClick={() => setLanguages(languages.includes(l) ? languages.filter((x) => x !== l) : [...languages, l])}>{l}</Choice>)}</div></div>
          {actions.blocked.length > 0 && <button type="button" onClick={() => change({ ...actions, blocked: [] })} className="min-h-11 text-cobalt underline underline-offset-4">Show {actions.blocked.length} hidden {actions.blocked.length === 1 ? 'person' : 'people'} again</button>}
        </div>
        <div>
          <Notice>These people are invented for the prototype. Requests stay on your device and nobody receives them.</Notice>
          {saved && <p className="mt-3 text-soft">This is the list saved on your device.</p>}
          {error && <div className="mt-4"><Notice tone="bad">{error}</Notice></div>}
          {shown?.length === 0 && <p className="mt-6 text-lg">Nobody fits these filters. Add an interest or choose other days in the planner.</p>}
          <ul className="mt-4">
            {shown?.map((m, i) => (
              <Person key={m.host.id} match={m} tint={TINTS[i % TINTS.length]!} request={actions.requests[m.host.id]} open={asking === m.host.id} onOpen={() => setAsking(asking === m.host.id ? null : m.host.id)}
                onSend={(text) => { change({ ...actions, requests: { ...actions.requests, [m.host.id]: text } }); setAsking(null); }}
                onCancel={() => { const { [m.host.id]: _, ...rest } = actions.requests; change({ ...actions, requests: rest }); }}
                onHide={() => change({ ...actions, blocked: [...actions.blocked, m.host.id] })} />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Person({ match: m, tint, request, open, onOpen, onSend, onCancel, onHide }: { match: HostMatch; tint: string; request?: string; open: boolean; onOpen: () => void; onSend: (t: string) => void; onCancel: () => void; onHide: () => void }) {
  const { host } = m;
  const [day, setDay] = useState(m.freeDates[0]!);
  const [text, setText] = useState('');
  const rows: [string, number, string][] = [
    ['Interests', m.parts.interests, m.common.length ? listText(m.common.map((i) => INTEREST_NAMES[i])) : 'None in common'],
    ['Language', m.parts.language, m.sharedLanguages.length ? listText(m.sharedLanguages) : `Speaks ${listText(host.languages)}`],
    ['Free days', m.parts.availability, listText(m.freeDates.map(niceDate))],
  ];
  return (
    <li className="grid gap-x-8 gap-y-4 border-b border-line py-6 md:grid-cols-[1fr_280px]">
      <div className="flex gap-4">
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full font-display text-2xl font-bold text-white" style={{ background: tint }}>{host.name[0]}</span>
        <div>
          <h2 className="text-2xl leading-tight">{host.name}</h2>
          <p className="text-soft">{host.kind === 'host' ? `Local host in ${host.area}` : `Traveler from ${host.area}`}</p>
          <p className="mt-2 max-w-[52ch] text-lg">{host.about}</p>
          <p className="mt-2 font-semibold">{host.offer}</p>
          {request !== undefined ? (
            <div className="mt-3"><p className="font-semibold text-turquoise">Request saved: {request}</p><p className="text-soft">Meet in a public place first, and tell a friend where you are.</p><button type="button" onClick={onCancel} className="min-h-11 text-cobalt underline underline-offset-4">Cancel request</button></div>
          ) : open ? (
            <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); onSend(`${niceDate(day)}${text.trim() ? `, "${text.trim()}"` : ''}`); }}>
              <div className="flex flex-wrap gap-2">{m.freeDates.map((d) => <Choice key={d} on={d === day} onClick={() => setDay(d)}>{niceDate(d)}</Choice>)}</div>
              <textarea aria-label={`Message to ${host.name}`} rows={2} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder="Say hello and what you would like to do" className="w-full rounded-md border border-line bg-white px-3 py-2 placeholder:text-soft" />
              <div className="flex gap-2"><Button type="submit">Send request</Button><Button kind="plain" onClick={onOpen}>Cancel</Button></div>
            </form>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2"><Button onClick={onOpen}>Ask {host.name} to meet</Button><Button kind="danger" onClick={onHide} aria-label={`Hide ${host.name}`}>Hide</Button></div>
          )}
        </div>
      </div>
      <div>
        <p className="font-display text-3xl font-bold text-cobalt tabular-nums">{Math.round(m.total * 100)}% match</p>
        <dl className="mt-2 space-y-2">
          {rows.map(([name, value, detail]) => (
            <div key={name}><dt className="flex justify-between text-sm font-semibold"><span>{name}</span><span className="tabular-nums">{Math.round(value * 100)}%</span></dt><dd><div className="h-1.5 bg-line"><div className="h-full bg-cobalt" style={{ width: `${value * 100}%` }} /></div><span className="text-sm text-soft">{detail}</span></dd></div>
          ))}
        </dl>
      </div>
    </li>
  );
}
