import { Camera, ImageUp, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Landmark } from '../../../shared/types.ts';
import { PlacePhoto } from '../components/PlacePhoto.tsx';
import { Button, IconButton, Notice } from '../components/ui.tsx';
import { get, post } from '../lib/api.ts';
import { cityTitle, clock, euro } from '../lib/format.ts';
import { canSpeak, speak, stopSpeaking } from '../lib/speech.ts';
import { useApp } from '../state.tsx';

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
type View = 'picture' | 'photo' | 'camera';

async function shrink(file: File): Promise<string> {
  const image = await createImageBitmap(file).catch(() => { throw new Error('This file is not a photo that the browser can read.'); });
  const k = Math.min(1, 1200 / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * k), height: Math.round(image.height * k) });
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function Scanner() {
  const { health, offline } = useApp();
  const [list, setList] = useState<Landmark[]>([]);
  const [id, setId] = useState('hagia-sophia');
  const [spot, setSpot] = useState<number | null>(0);
  const [view, setView] = useState<View>('picture');
  const [photo, setPhoto] = useState('');
  const [status, setStatus] = useState<{ tone: 'info' | 'bad' | 'warn'; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const live = health?.mode === 'live' && !offline;

  useEffect(() => { get<Landmark[]>('/landmarks').then((r) => setList(r.data)).catch((e: Error) => setStatus({ tone: 'bad', text: e.message })); return stopSpeaking; }, []);
  useEffect(() => {
    if (view !== 'camera') return;
    let stream: MediaStream | null = null;
    let gone = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (gone) stream.getTracks().forEach((t) => t.stop());
        else if (video.current) video.current.srcObject = stream;
      } catch { if (!gone) { setView('picture'); setStatus({ tone: 'bad', text: 'The camera could not start. Allow camera access in the browser, or upload a photo.' }); } }
    })();
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [view]);

  const mark = list.find((l) => l.id === id);
  const choose = (next: string) => { stopSpeaking(); setId(next); setSpot(0); if (view === 'picture') setStatus(null); };

  async function upload(f: File) {
    setStatus(null);
    try {
      const url = await shrink(f);
      setPhoto(url);
      setView('photo');
      setSpot(0);
      if (!live) { setStatus({ tone: 'warn', text: 'Photo recognition needs live AI. Choose the landmark in your photo from the list.' }); return; }
      setScanning(true);
      const r = await post<{ landmarkId: string | null; confidence: string; reason: string }>('/landmarks/identify', { mediaType: 'image/jpeg', base64: url.split(',')[1] });
      if (r.landmarkId) { setId(r.landmarkId); setStatus({ tone: 'info', text: `Recognized with ${r.confidence} confidence. ${r.reason}` }); }
      else setStatus({ tone: 'warn', text: `No known landmark found. ${r.reason} Choose one from the list if you know it.` });
    } catch (e) { setStatus({ tone: 'bad', text: (e as Error).message }); } finally { setScanning(false); }
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 lg:px-6">
      <h1 className="text-[2.1rem] leading-[1.08]">Landmark scanner</h1>
      <p className="mt-3 max-w-[62ch] text-lg text-soft">Choose a landmark, upload a photo or open your camera. Information appears on top of the picture. This is a simulation of the planned AR view.</p>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          <div className="relative aspect-[4/3] overflow-hidden bg-ink">
            {view === 'picture' && mark && <PlacePhoto photoUrl={mark.photoUrl} name={mark.name} category={mark.period} className="absolute inset-0 size-full border-0" />}
            {view === 'photo' && <img src={photo} alt="Your photo" className="absolute inset-0 size-full object-cover" />}
            {view === 'camera' && <video ref={video} autoPlay playsInline muted className="absolute inset-0 size-full object-cover" />}
            {scanning && <div className="absolute inset-x-0 bottom-0 bg-ink p-4 text-white" role="status"><p className="mb-2 font-semibold">Looking for a landmark in your photo</p><div className="working" /></div>}
            {mark && !scanning && (
              <>
                <div className="absolute top-3 left-3 max-w-[45%] bg-ink px-3 py-2 text-white max-sm:hidden"><p className="font-display text-xl leading-tight font-bold">{mark.name}</p><p className="text-sm">{mark.period}</p></div>
                {mark.hotspots.map((h, i) => {
                  const on = spot === i;
                  return (
                    <button key={h.title} type="button" aria-label={h.title} aria-pressed={on} onClick={() => setSpot(on ? null : i)} style={{ left: `${h.x}%`, top: `${h.y}%` }} className="absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center">
                      <span className={`grid size-7 place-items-center rounded-full border-[3px] border-white text-sm font-bold text-white shadow-[0_0_0_2px_rgb(16_36_62/0.5)] transition-transform ${on ? 'scale-125 bg-tulip' : 'bg-cobalt'}`}>{i + 1}</span>
                    </button>
                  );
                })}
                {spot !== null && mark.hotspots[spot] && (
                  <div className="absolute inset-x-3 bottom-3 max-w-md bg-paper p-3 max-sm:hidden"><Spot mark={mark} spot={spot} close={() => setSpot(null)} /></div>
                )}
              </>
            )}
          </div>
          {mark && <p className="bg-ink px-3 py-2 text-white sm:hidden"><span className="font-display text-lg font-bold">{mark.name}</span></p>}
          {mark && spot !== null && mark.hotspots[spot] && <div className="border border-t-0 border-line p-3 sm:hidden"><Spot mark={mark} spot={spot} close={() => setSpot(null)} /></div>}
          <div className="mt-3 flex flex-wrap gap-2">
            <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
            <Button onClick={() => file.current?.click()} disabled={scanning}><ImageUp size={18} />Upload a photo</Button>
            <Button kind="plain" onClick={() => { setStatus(null); setView(view === 'camera' ? 'picture' : 'camera'); }}><Camera size={18} />{view === 'camera' ? 'Close camera' : 'Use camera'}</Button>
            {view === 'photo' && <Button kind="plain" onClick={() => { setView('picture'); setStatus(null); }}>Back to landmark photo</Button>}
          </div>
          {status && <div className="mt-3"><Notice tone={status.tone}>{status.text}</Notice></div>}
          {view !== 'picture' && <p className="mt-3 text-soft">The points show topics of the landmark. They do not follow the exact position in your {view === 'photo' ? 'photo' : 'camera picture'}.</p>}
          <ul aria-label="Landmarks" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
            {list.map((l) => (
              <li key={l.id}>
                <button type="button" aria-pressed={l.id === id} onClick={() => choose(l.id)} className="w-full text-left">
                  <PlacePhoto photoUrl={l.photoUrl} name={l.name} category={cityTitle(l.city)} className={`aspect-square w-full border-2 ${l.id === id ? 'border-cobalt' : 'border-line'}`} />
                  <span className={`mt-1 block text-sm leading-tight font-semibold ${l.id === id ? 'text-cobalt' : ''}`}>{l.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {mark && (
          <section aria-label={`About ${mark.name}`}>
            <h2 className="text-3xl">{mark.name}</h2>
            <p className="text-soft">{cityTitle(mark.city)}. {mark.period}.</p>
            <p className="mt-4 text-lg leading-relaxed">{mark.story}</p>
            {canSpeak && <Button kind="plain" className="mt-3" onClick={() => speak(`${mark.name}. ${mark.story} ${mark.etiquette}`)}><Volume2 size={18} />Read aloud</Button>}
            <dl className="mt-6">
              {([['Ticket', mark.cost ? euro(mark.cost) : 'Free'], ['Open', `${clock(mark.open)} to ${clock(mark.close)}`], ['Closed', mark.closedDays.length ? mark.closedDays.map((d) => WEEKDAYS[d]).join(', ') : 'Open every day']] as const).map(([k, v]) => <div key={k} className="flex justify-between border-t border-line py-2.5"><dt className="font-semibold">{k}</dt><dd className="tabular-nums">{v}</dd></div>)}
            </dl>
            <h3 className="mt-5 text-xl">Good to know</h3>
            <p className="mt-1 leading-relaxed">{mark.etiquette}</p>
            <p className="mt-4 text-sm text-soft">Ticket prices and hours are sample values. Check the official site before you go.</p>
          </section>
        )}
      </div>
    </div>
  );
}

const Spot = ({ mark, spot, close }: { mark: Landmark; spot: number; close: () => void }) => (
  <div className="flex items-start justify-between gap-2"><div><p className="text-lg leading-tight font-semibold">{spot + 1}. {mark.hotspots[spot]!.title}</p><p className="mt-1">{mark.hotspots[spot]!.text}</p></div><IconButton label="Close" className="-mt-1 -mr-1 shrink-0" onClick={close}><X size={18} /></IconButton></div>
);
