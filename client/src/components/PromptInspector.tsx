import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Shot, TraceStep } from '../../../shared/types.ts';
import { duration } from '../lib/format.ts';
import { useApp } from '../state.tsx';
import { AGENTS } from './agents.ts';
import { PromptText } from './PromptText.tsx';
import { IconButton, Notice, Segments } from './ui.tsx';

type Tab = 'prompt' | 'input' | 'output';
const MODES = { live: 'Live AI answer', demo: 'Rule-Based Fallback (demo)', fallback: 'Rule-Based Fallback (AI failed)' };

export function PromptInspector({ picked, setPicked }: { picked: number | null; setPicked: (id: number) => void }) {
  const { setInspector, run, shot, setShot } = useApp();
  const [tab, setTab] = useState<Tab>('prompt');
  const step = run.steps.find((s) => s.id === picked) ?? run.steps[0];
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setInspector(false); };
    addEventListener('keydown', close);
    return () => removeEventListener('keydown', close);
  }, [setInspector]);
  const tokens = run.steps.reduce((n, s) => n + (s.tokens ? s.tokens.input + s.tokens.output : 0), 0);

  return (
    <aside aria-label="Agent Pipeline Inspector" className="no-print fixed inset-0 z-40 flex flex-col border-l border-slate-200 bg-paper shadow-2xl md:left-auto md:w-[680px]">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
        <div>
          <h2 className="text-lg font-bold text-ink">Agent Pipeline Inspector</h2>
          <p className="text-xs text-soft">Draft (Analyzer + Planner) → Validate &amp; Optimize (Code Check + Budget Optimizer + Reviewer)</p>
        </div>
        <IconButton label="Close the inspector" onClick={() => setInspector(false)}><X size={20} /></IconButton>
      </header>
      <div className="border-b border-line px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-semibold">Prompt style for the next plan</span>
          <div className="w-60"><Segments<Shot> label="Prompt style" value={shot} options={[['zero', 'Zero-shot'], ['few', 'Few-shot']]} onChange={setShot} /></div>
        </div>
        {run.steps.length > 0 && (
          <p className="mt-2 text-soft">
            This run: {run.shot === 'few' ? 'few-shot' : 'zero-shot'}, {run.steps.filter((s) => s.agent !== 'code').length} agent turns, {run.steps.filter((s) => s.agent === 'code').length} code checks and tools
            {tokens ? `, ${tokens.toLocaleString('en')} tokens with ${run.model}` : ''}.
          </p>
        )}
      </div>
      {!step ? (
        <p className="p-5 text-lg text-soft">Create a plan to see the prompt, the input and the answer of every agent here.</p>
      ) : (
        <div className="grid min-h-0 flex-1 grid-rows-[auto_1fr] md:grid-cols-[210px_1fr] md:grid-rows-1">
          <ol aria-label="Steps" className="flex gap-1 overflow-auto border-b border-line p-2 md:block md:border-r md:border-b-0">
            {run.steps.map((s) => (
              <li key={s.id} className="shrink-0">
                <button type="button" aria-current={s.id === step.id} onClick={() => setPicked(s.id)} className={`w-full rounded-md border-l-4 px-2.5 py-1.5 text-left ${s.id === step.id ? 'bg-water' : 'hover:bg-water'} ${s.agent === 'code' ? 'md:ml-2 md:w-[calc(100%-0.5rem)]' : ''}`} style={{ borderColor: AGENTS[s.agent].color }}>
                  <span className="block text-[0.95rem] leading-tight font-semibold">{s.agent === 'code' ? s.title.replace('Tool ', '') : AGENTS[s.agent].name}</span>
                  <span className={`text-sm ${s.status === 'problem' ? 'text-tulip' : 'text-soft'}`}>{s.status === 'problem' ? 'Problem found' : s.round > 1 ? `Round ${s.round}` : s.agent === 'planner' ? (s.output as { action: string }).action : duration(s.ms)}</span>
                </button>
              </li>
            ))}
          </ol>
          <Detail step={step} tab={tab} setTab={setTab} />
        </div>
      )}
    </aside>
  );
}

function Detail({ step, tab, setTab }: { step: TraceStep; tab: Tab; setTab: (t: Tab) => void }) {
  const model = step.agent !== 'code';
  const facts = [model ? MODES[step.mode] : 'Runs as normal code', duration(step.ms), ...(step.tokens ? [`${step.tokens.input} tokens in, ${step.tokens.output} out`] : []), ...((step.attempts ?? 0) > 1 ? [`${step.attempts} attempts`] : [])];
  return (
    <div className="flex min-h-0 flex-col overflow-auto p-5">
      <h3 className="text-xl" style={{ color: AGENTS[step.agent].color }}>{model ? AGENTS[step.agent].name : step.title}</h3>
      <p className="mt-1">{step.reason}</p>
      <ul className="mt-2 flex flex-wrap gap-x-4 text-sm text-soft">{facts.map((f) => <li key={f}>{f}</li>)}</ul>
      {step.errors && step.errors.length > 0 && <div className="mt-3"><Notice tone={step.mode === 'live' && model ? 'warn' : 'bad'}>{step.mode === 'live' && model && <p className="mb-1 font-semibold">The first answer was rejected. The agent corrected it.</p>}<ul className="space-y-1">{step.errors.map((e, i) => <li key={i}>{e}</li>)}</ul></Notice></div>}
      {model && (
        <div className="mt-4"><Segments<Tab> label="Part of the step" value={tab} options={[['prompt', 'Prompt'], ['input', 'Input'], ['output', 'Output']]} onChange={setTab} /></div>
      )}
      {model && step.mode === 'demo' && tab !== 'output' && <p className="mt-3 text-sm text-soft">Demo mode: a model would receive this text. The output comes from rules.</p>}
      <div className="mt-3">
        {model && tab === 'prompt' && <PromptText key={step.id} prompt={step.system!} />}
        {model && tab === 'input' && step.messages!.map((m, i) => (
          <div key={i} className="mb-4"><p className="mb-1 font-semibold">{m.role === 'user' ? (i ? 'Next message to the agent' : 'First message to the agent') : 'Earlier answer of the agent'}</p><PromptText prompt={m.content} open={['trip', 'limits', 'user_note', 'issues', 'budget', 'plan', 'request']} /></div>
        ))}
        {(!model || tab === 'output') && <pre className="overflow-auto border border-line bg-white p-3 font-mono text-[0.8rem] leading-relaxed whitespace-pre-wrap">{JSON.stringify(step.output, null, 2)}</pre>}
      </div>
    </div>
  );
}
