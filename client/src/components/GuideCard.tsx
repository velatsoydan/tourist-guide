import { useEffect, useState } from 'react';
import type { HostMatch } from '../../../shared/types.ts';
import { INTEREST_NAMES, listText, niceDate } from '../lib/format.ts';
import { Button, Choice } from './ui.tsx';

export const GUIDE_TINTS = ['#20419a', '#0b7a7a', '#b92f27', '#7a4a9e', '#8a5a00'];

export interface GuideCardProps {
  match: HostMatch;
  tint: string;
  request?: string;
  open: boolean;
  onOpen: () => void;
  onSend: (text: string) => void;
  onCancel: () => void;
  onHide?: () => void;
}

export function GuideCard({ match: m, tint, request, open, onOpen, onSend, onCancel, onHide }: GuideCardProps) {
  const { host } = m;
  const [day, setDay] = useState(m.freeDates[0] ?? '');
  const [text, setText] = useState('');

  useEffect(() => {
    if (!m.freeDates.includes(day)) setDay(m.freeDates[0] ?? '');
  }, [m.freeDates, day]);

  const rows: [string, number, string][] = [
    ['Interests', m.parts.interests, m.common.length ? listText(m.common.map((i) => INTEREST_NAMES[i])) : 'None in common'],
    ['Language', m.parts.language, m.sharedLanguages.length ? listText(m.sharedLanguages) : `Speaks ${listText(host.languages)}`],
    ['Free days', m.parts.availability, listText(m.freeDates.map(niceDate))],
  ];

  return (
    <li className="grid gap-x-8 gap-y-4 border-b border-line py-6 md:grid-cols-[1fr_260px]">
      <div className="flex gap-4">
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full font-display text-2xl font-bold text-white" style={{ background: tint }}>{host.name[0]}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-2xl leading-tight">{host.name}</h3>
          <p className="text-soft">{host.kind === 'host' ? `Local host in ${host.area}` : `Traveler from ${host.area}`}</p>
          <p className="mt-2 max-w-[52ch] text-base leading-relaxed">{host.about}</p>
          <p className="mt-2 font-semibold">{host.offer}</p>
          {request !== undefined ? (
            <div className="mt-3">
              <p className="font-semibold text-turquoise">Request saved: {request}</p>
              <p className="text-sm text-soft">Meet in a public place first, and tell a friend where you are.</p>
              <button type="button" onClick={onCancel} className="min-h-11 text-cobalt underline underline-offset-4">Cancel request</button>
            </div>
          ) : open ? (
            <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); onSend(`${niceDate(day)}${text.trim() ? `, "${text.trim()}"` : ''}`); }}>
              <div className="flex flex-wrap gap-2">{m.freeDates.map((d) => <Choice key={d} on={d === day} onClick={() => setDay(d)}>{niceDate(d)}</Choice>)}</div>
              <textarea aria-label={`Message to ${host.name}`} rows={2} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder="Say hello and what you would like to do" className="w-full rounded-md border border-line bg-white px-3 py-2 placeholder:text-soft" />
              <div className="flex flex-wrap gap-2"><Button type="submit">Send request</Button><Button kind="plain" onClick={onOpen}>Cancel</Button></div>
            </form>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={onOpen}>Ask {host.name} to meet</Button>
              {onHide && <Button kind="danger" onClick={onHide} aria-label={`Hide ${host.name}`}>Hide</Button>}
            </div>
          )}
        </div>
      </div>
      <div>
        <p className="font-display text-3xl font-bold text-cobalt tabular-nums">{Math.round(m.total * 100)}% match</p>
        <dl className="mt-2 space-y-2">
          {rows.map(([name, value, detail]) => (
            <div key={name}>
              <dt className="flex justify-between text-sm font-semibold"><span>{name}</span><span className="tabular-nums">{Math.round(value * 100)}%</span></dt>
              <dd><div className="h-1.5 bg-line"><div className="h-full bg-cobalt" style={{ width: `${value * 100}%` }} /></div><span className="text-sm text-soft">{detail}</span></dd>
            </div>
          ))}
        </dl>
      </div>
    </li>
  );
}
