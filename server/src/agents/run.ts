import type { z } from 'zod';
import type { AgentId, RunEvent, RunMode, Shot, TraceStep } from '../../../shared/types.ts';
import type { ChatInput, Message, Provider } from '../llm/provider.ts';
import { parseAnswer } from '../llm/json.ts';

export interface Run {
  provider: Provider | null;
  shot: Shot;
  emit: (e: RunEvent) => void;
  steps: TraceStep[];
}

const MAX_ATTEMPTS = 2;

export function record(run: Run, step: Omit<TraceStep, 'id'>): TraceStep {
  const full = { ...step, id: run.steps.length + 1 };
  run.steps.push(full);
  run.emit({ type: 'step', step: full });
  return full;
}

interface Ask<T> {
  agent: AgentId;
  title: string;
  round: number;
  system: string;
  messages: Message[];
  image?: ChatInput['image'];
  schema: z.ZodType<T>;
  /** Rule-based answer for demo mode, also used when the AI service fails. */
  demo: () => T;
}

/** Runs one agent turn: ask, validate, send errors back once, and fall back to rules if needed. */
export async function ask<T extends { reason: string }>(run: Run, a: Ask<T>): Promise<T> {
  run.emit({ type: 'step-start', agent: a.agent, title: a.title, round: a.round });
  const started = performance.now();
  const messages = [...a.messages];
  const errors: string[] = [];
  const tokens = { input: 0, output: 0 };
  let attempts = 0;
  let value: T | null = null;

  while (run.provider && !value && attempts < MAX_ATTEMPTS) {
    attempts++;
    try {
      const answer = await run.provider.chat({ system: a.system, messages, image: a.image });
      tokens.input += answer.tokens.input;
      tokens.output += answer.tokens.output;
      const parsed = parseAnswer(answer.text, a.schema);
      if (parsed.ok) value = parsed.value;
      else {
        errors.push(...parsed.errors);
        messages.push({ role: 'assistant', content: answer.text }, { role: 'user', content: `Your answer had these problems:\n- ${parsed.errors.join('\n- ')}\nSend the corrected JSON object only.` });
      }
    } catch (e) {
      const timeout = (e as Error).name === 'TimeoutError';
      errors.push(timeout ? 'The AI service did not answer in time.' : e instanceof TypeError ? 'The AI service cannot be reached.' : (e as Error).message);
      run.provider = null;
    }
  }

  const mode: RunMode = value ? 'live' : attempts ? 'fallback' : 'demo';
  value ??= a.schema.parse(a.demo());
  record(run, {
    agent: a.agent, title: a.title, round: a.round, mode, status: mode === 'fallback' ? 'problem' : 'ok', reason: value.reason,
    ms: performance.now() - started, system: a.system, messages, output: value, errors, attempts, ...(tokens.input ? { tokens } : {}),
  });
  return value;
}
