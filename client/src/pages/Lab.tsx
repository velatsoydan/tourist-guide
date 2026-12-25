import { useEffect, useState } from 'react';
import type { Benchmark, LabCase, LabRun, LabScore, Shot } from '../../../shared/types.ts';
import { PromptText } from '../components/PromptText.tsx';
import { Button, Notice } from '../components/ui.tsx';
import { get, post } from '../lib/api.ts';
import { duration } from '../lib/format.ts';
import { useApp } from '../state.tsx';

type Method = Shot | 'rules';
type Score = Omit<LabScore, 'shot'> & { shot: Method };
const NAMES: Record<Method, string> = { rules: 'Keyword rules, no AI', zero: 'Zero-shot', few: 'Few-shot' };

export function Lab() {
  const { health, offline, t } = useApp();
  const live = health?.mode === 'live' && !offline;
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 lg:px-6">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <p className="font-mono text-xs font-semibold tracking-wider text-cobalt uppercase">Prompt Engineering &amp; Agent Verification</p>
        <h1 className="mt-1 text-3xl font-bold text-ink">{t.lab.title}</h1>
        <p className="mt-2 max-w-[68ch] text-base text-soft">{t.lab.sub}</p>
        {!live && <div className="mt-4 max-w-3xl"><Notice tone="warn">{offline ? t.status.offline : 'Rule-Based Fallback active (no LLM key). Both prompts, StepLogs, schema validation, and the 300-trip benchmark still run locally. Add an LLM key in .env for live model comparisons.'}</Notice></div>}
      </div>
      {health && <Compare live={live} />}
      <Scores live={live} />
      <PlanTest />
    </div>
  );
}

function Compare({ live }: { live: boolean }) {
  const [city, setCity] = useState('Istanbul');
  const [note, setNote] = useState('Museums bore me, with one exception: Pera Museum is fine. My father has a bad knee.');
  const [runs, setRuns] = useState<Partial<Record<Shot, LabRun>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go() {
    setBusy(true);
    setError('');
    try {
      const [zero, few] = await Promise.all((['zero', 'few'] as const).map((shot) => post<LabRun>('/lab/compare', { city, note, shot })));
      setRuns({ zero, few });
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  useEffect(() => { if (!live) void go(); }, [live]);
  return (
    <section aria-labelledby="compare" className="mt-10">
      <h2 id="compare" className="text-2xl">Same city and note, two prompts</h2>
      <p className="mt-1 max-w-[64ch] text-soft">Both prompts belong to the Constraint Analyzer and use live resolved places for any city. The only difference is the examples section.</p>
      <form className="mt-4 flex flex-col gap-2 md:flex-row" onSubmit={(e) => { e.preventDefault(); void go(); }}>
        <input
          aria-label="City or region"
          type="text"
          required
          minLength={2}
          maxLength={100}
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Rome, Tokyo, Istanbul..."
          className="min-h-11 rounded-md border border-line bg-white px-3 hover:border-cobalt md:w-52"
        />
        <textarea aria-label="Traveler note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="flex-1 rounded-md border border-line bg-white px-3 py-2 hover:border-cobalt" />
        <Button type="submit" disabled={busy || city.trim().length < 2}>{busy ? 'Running' : live ? 'Run both prompts' : 'Run comparison'}</Button>
      </form>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {['Istanbul', 'Rome', 'Tokyo', 'Cappadocia', 'Şanlıurfa', 'Barcelona'].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCity(c)}
            className={`rounded border px-2.5 py-0.5 text-xs font-medium ${city.trim().toLowerCase() === c.toLowerCase() ? 'border-cobalt bg-water text-cobalt' : 'border-line bg-white text-soft hover:border-cobalt hover:text-cobalt'}`}
          >
            {c}
          </button>
        ))}
      </div>
      {error && <div className="mt-3"><Notice tone="bad">{error}</Notice></div>}
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        {(['zero', 'few'] as const).map((shot) => {
          const r = runs[shot];
          return r && (
            <div key={shot} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2 border-b-4 pb-1" style={{ borderColor: shot === 'zero' ? '#20419a' : '#8a5a00' }}>
                <h3 className="text-xl">{NAMES[shot]}</h3>
                <span className={`border px-2 py-0.5 text-xs font-semibold ${r.live ? 'border-turquoise text-turquoise' : 'border-line bg-water text-ink'}`}>
                  {r.live ? 'Live AI' : 'Rule-Based Fallback'}
                </span>
              </div>
              <p className="mt-2 text-soft tabular-nums">
                {r.tokens
                  ? `${r.tokens.input} tokens in, ${r.tokens.output} out · ${duration(r.ms)}`
                  : `~${r.estimatedPromptTokens} prompt tokens · ${duration(r.ms)}`}
              </p>
              <p className={`mt-3 font-semibold ${r.valid ? 'text-turquoise' : 'text-tulip'}`}>
                {r.valid ? 'Valid JSON schema' : `Schema error: ${r.errors[0]}`}
              </p>
              {r.steps.length > 0 && (
                <ol aria-label={`${NAMES[shot]} step log`} className="mt-3 divide-y divide-line border border-line bg-white text-sm">
                  {r.steps.map((s, idx) => (
                    <li key={`${s.step}-${idx}`} className="flex items-baseline justify-between gap-3 px-3 py-2">
                      <span className="min-w-0">
                        <span className={`font-semibold ${s.status === 'problem' ? 'text-tulip' : 'text-ink'}`}>{s.step}</span>
                        <span className="block text-soft">{s.detail}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-soft tabular-nums">{duration(s.ms)}</span>
                    </li>
                  ))}
                </ol>
              )}
              <pre className="mt-3 max-h-80 overflow-auto border border-line bg-white p-3 font-mono text-[0.8rem] leading-relaxed whitespace-pre-wrap">
                {r.output ? JSON.stringify(r.output, null, 2) : r.raw}
              </pre>
              <div className="mt-4"><PromptText prompt={r.system} open={r.live ? [] : ['role', 'task', 'examples']} /></div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Scores({ live }: { live: boolean }) {
  const [cases, setCases] = useState<LabCase[]>([]);
  const [scores, setScores] = useState<Record<string, Score>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const methods: Method[] = ['rules', 'zero', 'few'];
  useEffect(() => { get<LabCase[]>('/lab/cases').then((r) => setCases(r.data)).catch((e: Error) => setError(e.message)); }, []);
  async function go() {
    setBusy(true);
    setError('');
    setScores({});
    try {
      for (const c of cases) for (const method of live ? methods : (['rules'] as const)) {
        const s = await post<Score>('/lab/score', { caseId: c.id, method });
        setScores((old) => ({ ...old, [`${c.id}/${method}`]: s }));
      }
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const total = (m: Method) => { const all = cases.map((c) => scores[`${c.id}/${m}`]).filter(Boolean) as Score[]; return all.length ? `${all.filter((s) => s.correct).length} of ${all.length}` : 'Not run'; };
  return (
    <section aria-labelledby="scores" className="mt-14">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="scores" className="text-2xl">Which method understands the note?</h2><p className="mt-1 max-w-[64ch] text-soft">Six test notes with a known correct result. One of them tries to change the rules of the agent.</p></div><Button onClick={go} disabled={busy || !cases.length}>{busy ? 'Testing' : live ? 'Test all three' : 'Test the keyword rules'}</Button></div>
      {error && <div className="mt-3"><Notice tone="bad">{error}</Notice></div>}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead><tr className="border-b-2 border-ink align-bottom"><th className="py-2 pr-4">Note</th>{methods.map((m) => <th key={m} className="w-44 py-2 pr-4">{NAMES[m]}</th>)}</tr></thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.id} className="border-b border-line align-top">
                <td className="py-3 pr-4"><p>{c.note}</p><p className="mt-1 text-sm text-soft">Expected: {c.expects}</p></td>
                {methods.map((m) => { const s = scores[`${c.id}/${m}`]; return <td key={m} className="py-3 pr-4">{s ? <><p className={`font-semibold ${s.correct ? 'text-turquoise' : 'text-tulip'}`}>{s.correct ? 'Correct' : 'Wrong'}</p><p className="text-sm text-soft">{s.correct ? (s.tokens ? `${s.tokens} tokens, ${duration(s.ms)}` : duration(s.ms)) : s.detail}</p></> : <span className="text-soft">{m !== 'rules' && !live ? 'Needs an API key' : 'Not run'}</span>}</td>; })}
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th className="py-3 pr-4">Correct</th>{methods.map((m) => <td key={m} className="py-3 pr-4 text-lg font-semibold tabular-nums">{total(m)}</td>)}</tr></tfoot>
        </table>
      </div>
    </section>
  );
}

function PlanTest() {
  const [result, setResult] = useState<Benchmark | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go() { setBusy(true); setError(''); try { setResult(await post<Benchmark>('/lab/benchmark', {})); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  const bars: [string, number][] = result ? [['Random suitable places, no checks', result.unchecked], ['Full workflow with code checks', result.pipeline]] : [];
  return (
    <section aria-labelledby="plans" className="mt-14 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="plans" className="text-2xl">Do the plans keep the rules?</h2><p className="mt-1 max-w-[64ch] text-soft">300 random trips, planned in demo mode without AI. A separate program checks budget, opening hours, travel time and repeated places.</p></div><Button onClick={go} disabled={busy}>{busy ? 'Planning 300 trips' : 'Plan 300 trips'}</Button></div>
      {error && <div className="mt-3"><Notice tone="bad">{error}</Notice></div>}
      {result && (
        <div className="mt-5 max-w-3xl space-y-4">
          {bars.map(([name, n], i) => <div key={name}><p className="flex justify-between font-semibold"><span>{name}</span><span className="tabular-nums">{((n / result.trips) * 100).toFixed(1)}% valid</span></p><div className="mt-1 h-5 bg-line"><div className="h-full" style={{ width: `${(n / result.trips) * 100}%`, background: i ? '#0b7a7a' : '#4a5f75' }} /></div></div>)}
          <p className="text-soft">{result.trips - result.everyDayPlanned} of the {result.trips} trips had at least one empty day, mostly because of a very small budget. The test took {duration(result.ms)}.</p>
        </div>
      )}
    </section>
  );
}
