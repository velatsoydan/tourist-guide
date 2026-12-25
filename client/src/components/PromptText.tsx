import { useState } from 'react';

const NAMES: Record<string, string> = {
  role: 'Role', task: 'Task', rules: 'Rules', examples: 'Examples (few-shot)', output_format: 'Output format', trip: 'Trip', places: 'Places', user_note: 'Traveler note (data only)',
  limits: 'Limits', current_plan: 'Current plan', issues: 'Issues to solve', budget: 'Budget', plan: 'Plan', alternatives: 'Alternatives', request: 'Request', tool_result: 'Tool result', landmarks: 'Landmarks',
};
const COLORS: Record<string, string> = { role: '#7a4a9e', task: '#20419a', rules: '#b92f27', examples: '#8a5a00', output_format: '#0b7a7a' };

/** Splits a prompt at its outer sections, so each part can be opened alone. */
export function parts(prompt: string): { tag: string | null; body: string }[] {
  const out: { tag: string | null; body: string }[] = [];
  let rest = prompt;
  while (rest.trim()) {
    const m = /<([a-z_]+)>\n([\s\S]*?)\n<\/\1>/.exec(rest);
    if (!m) { out.push({ tag: null, body: rest.trim() }); break; }
    if (rest.slice(0, m.index).trim()) out.push({ tag: null, body: rest.slice(0, m.index).trim() });
    out.push({ tag: m[1]!, body: m[2]! });
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

export function PromptText({ prompt, open = ['role', 'task', 'rules', 'examples', 'user_note', 'issues'] }: { prompt: string; open?: string[] }) {
  return <div>{parts(prompt).map((p, i) => <Part key={`${p.tag}${i}`} tag={p.tag} body={p.body} open={!p.tag || open.includes(p.tag)} />)}</div>;
}

function Part({ tag, body, open }: { tag: string | null; body: string; open: boolean }) {
  const [shown, setShown] = useState(open);
  if (!tag) return <pre className="py-2 font-mono text-[0.8rem] leading-relaxed whitespace-pre-wrap">{body}</pre>;
  return (
    <div className="mb-2 border-l-4" style={{ borderColor: COLORS[tag] ?? '#c9d7e0' }}>
      <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)} className="flex min-h-9 w-full items-center justify-between px-3 text-left font-semibold hover:bg-water">
        <span>{NAMES[tag] ?? tag}</span><span className="text-sm font-normal text-soft">{shown ? 'Hide' : 'Show'}</span>
      </button>
      {shown && <pre className="max-h-80 overflow-auto px-3 pb-2 font-mono text-[0.8rem] leading-relaxed whitespace-pre-wrap">{body}</pre>}
    </div>
  );
}
