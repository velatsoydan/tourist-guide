import { Check, TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useApp } from '../state.tsx';
import { AGENTS } from './agents.ts';

export function AgentTimeline({ onPick }: { onPick: (id: number) => void }) {
  const { run } = useApp();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (run.status === 'running') end.current?.scrollIntoView({ block: 'nearest' }); }, [run.steps.length, run.current, run.status]);
  return (
    <div>
      <ol aria-label="Agent steps">
        {run.steps.map((s, i) => {
          const a = AGENTS[s.agent];
          const sameAsBefore = run.steps[i - 1]?.agent === s.agent;
          return (
            <li key={s.id} className={`relative pl-9 ${s.agent === 'code' ? 'ml-5' : ''}`}>
              <span aria-hidden className="absolute top-0 bottom-0 left-[10px] w-0.5 bg-line" />
              <span aria-hidden className="absolute top-3 left-0 grid size-[22px] place-items-center rounded-full border-2 border-white text-white" style={{ background: s.status === 'problem' ? '#b92f27' : a.color }}>{s.status === 'problem' ? <TriangleAlert size={12} /> : <Check size={13} strokeWidth={3} />}</span>
              <button type="button" onClick={() => onPick(s.id)} className="w-full rounded-md py-2 pr-2 text-left hover:bg-water">
                {!sameAsBefore && s.agent !== 'code' && <span className="block font-semibold" style={{ color: a.color }}>{a.name}{s.round > 1 ? `, round ${s.round}` : ''}</span>}
                {s.agent === 'code' && <span className="block text-sm font-semibold text-soft">{s.title}</span>}
                <span className="block text-[0.95rem] leading-snug">{s.reason}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {run.status === 'running' && (
        <div className="mt-3" role="status">
          <p className="mb-2 font-semibold">{run.current ? `${AGENTS[run.current.agent].name} is working` : 'Working'}</p>
          <div className="working" />
        </div>
      )}
      <div ref={end} />
    </div>
  );
}
