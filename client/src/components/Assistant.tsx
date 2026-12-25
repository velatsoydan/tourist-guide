import { Mic, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { answer, QUESTIONS } from '../lib/assistant.ts';
import { canListen, canSpeak, listen, speak, stopSpeaking } from '../lib/speech.ts';
import { useApp } from '../state.tsx';
import { Button, IconButton } from './ui.tsx';

export function Assistant() {
  const { trip, offline } = useApp();
  const [text, setText] = useState('');
  const [voice, setVoice] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [log, setLog] = useState<{ q: string; a: string }[]>([]);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => { setLog([]); }, [trip?.id]);
  useEffect(() => () => { stopSpeaking(); stop.current?.(); }, []);
  if (!trip) return null;

  function ask(q: string) {
    if (!q.trim()) return;
    const a = answer(trip!, q);
    setLog((l) => [{ q: q.trim(), a }, ...l].slice(0, 12));
    setText('');
    if (voice) speak(a);
  }
  return (
    <section aria-labelledby="assistant" className="no-print mt-10 border-t-4 border-cobalt pt-5">
      <div className="flex items-center justify-between">
        <h2 id="assistant" className="text-2xl">Offline assistant</h2>
        {canSpeak && <IconButton label={voice ? 'Turn voice answers off' : 'Turn voice answers on'} aria-pressed={voice} onClick={() => { stopSpeaking(); setVoice(!voice); }}>{voice ? <Volume2 size={20} /> : <VolumeX size={20} />}</IconButton>}
      </div>
      <p className="mt-1 text-soft">Answers come from this saved trip, so they work without internet.</p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">{QUESTIONS.map((q) => <button key={q} type="button" onClick={() => ask(q)} className="py-1 text-cobalt underline decoration-line underline-offset-4 hover:decoration-cobalt">{q}</button>)}</div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input aria-label="Your question" value={text} onChange={(e) => setText(e.target.value)} placeholder="When does the museum close?" className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-white px-3 placeholder:text-soft hover:border-cobalt" />
        {canListen && !offline && <IconButton label={hearing ? 'Stop listening' : 'Ask by voice'} className={`border border-line ${hearing ? 'bg-tulip text-white hover:bg-tulip hover:text-white' : ''} size-11`} onClick={() => { if (hearing) { stop.current?.(); return; } setHearing(true); stop.current = listen(ask, () => setHearing(false)); }}><Mic size={20} /></IconButton>}
        <Button type="submit">Ask</Button>
      </form>
      <dl aria-live="polite" className="mt-4 space-y-4">
        {log.map((x, i) => <div key={log.length - i}><dt className="text-soft">{x.q}</dt><dd className="mt-1 max-w-[62ch] text-lg">{x.a}</dd></div>)}
      </dl>
    </section>
  );
}
