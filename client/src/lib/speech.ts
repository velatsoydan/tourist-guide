export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
export function speak(text: string) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  speechSynthesis.speak(u);
}
export const stopSpeaking = () => { if (canSpeak) speechSynthesis.cancel(); };

interface Recognition { lang: string; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onerror: () => void; onend: () => void; start(): void; stop(): void }
const Recognizer = (typeof window !== 'undefined' ? ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition) : undefined) as (new () => Recognition) | undefined;
export const canListen = !!Recognizer;
export function listen(onText: (t: string) => void, onEnd: () => void) {
  const r = new Recognizer!();
  r.lang = 'en-US';
  r.onresult = (e) => onText(e.results[0]![0].transcript);
  r.onerror = onEnd;
  r.onend = onEnd;
  r.start();
  return () => r.stop();
}
