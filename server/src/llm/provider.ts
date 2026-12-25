import type { ProviderConfig } from '../config.ts';

export interface Message { role: 'user' | 'assistant'; content: string }
export interface ChatInput { system: string; messages: Message[]; image?: { mediaType: string; base64: string } }
export interface ChatResult { text: string; tokens: { input: number; output: number } }
export interface Provider { name: string; model: string; callsLeft(): number; chat(input: ChatInput): Promise<ChatResult> }

const MAX_TOKENS = 4000;

function anthropicBody({ system, messages, image }: ChatInput, model: string) {
  const last = messages.length - 1;
  return {
    model, system, max_tokens: MAX_TOKENS,
    messages: messages.map((m, i) => ({
      role: m.role,
      content: image && i === last ? [{ type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.base64 } }, { type: 'text', text: m.content }] : m.content,
    })),
  };
}

function openaiBody({ system, messages, image }: ChatInput, model: string) {
  const last = messages.length - 1;
  return {
    model,
    messages: [{ role: 'system', content: system }, ...messages.map((m, i) => ({
      role: m.role,
      content: image && i === last ? [{ type: 'text', text: m.content }, { type: 'image_url', image_url: { url: `data:${image.mediaType};base64,${image.base64}` } }] : m.content,
    }))],
  };
}

export function createProvider(config: ProviderConfig, dailyCalls: number): Provider {
  let day = '';
  let used = 0;
  const today = () => { const d = new Date().toISOString().slice(0, 10); if (d !== day) { day = d; used = 0; } };
  const anthropic = config.format === 'anthropic';

  return {
    name: config.name,
    model: config.model,
    callsLeft() { today(); return Math.max(0, dailyCalls - used); },
    async chat(input) {
      today();
      if (used >= dailyCalls) throw new Error('The daily limit for AI calls is reached.');
      used++;
      const res = await fetch(`${config.baseUrl}${anthropic ? '/messages' : '/chat/completions'}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(anthropic ? { 'x-api-key': config.key, 'anthropic-version': '2023-06-01' } : { authorization: `Bearer ${config.key}` }) },
        body: JSON.stringify(anthropic ? anthropicBody(input, config.model) : openaiBody(input, config.model)),
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) {
        console.error(`${config.name} answered ${res.status}:`, (await res.text()).slice(0, 400));
        throw new Error(res.status === 401 || res.status === 403 ? 'The AI service did not accept the API key.' : res.status === 429 ? 'The AI service is busy or the free quota is used up.' : `The AI service answered with error ${res.status}.`);
      }
      const data = (await res.json()) as any;
      const text = anthropic ? data.content?.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('') : data.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text) throw new Error('The AI service sent an empty answer.');
      return { text, tokens: { input: data.usage?.input_tokens ?? data.usage?.prompt_tokens ?? 0, output: data.usage?.output_tokens ?? data.usage?.completion_tokens ?? 0 } };
    },
  };
}
