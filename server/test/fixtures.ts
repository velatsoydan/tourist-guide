import type { Constraints, TripRequest } from '../../shared/types.ts';
import type { ChatInput, Provider } from '../src/llm/provider.ts';

export const req: TripRequest = { city: 'istanbul', startDate: '2027-04-05', days: 2, budget: 150, interests: ['history', 'views'], pace: 'normal', note: '' };
export const limits: Constraints = { maxWalkMinutes: 25, dayStart: 570, dayEnd: 1260, maxStops: 4, mustInclude: [], avoid: [], notes: [], conflicts: [], missing: [] };
/** A provider that gives prepared answers and remembers what it was asked. */
export function fakeProvider(answers: (string | Error | ((input: ChatInput) => string))[]) {
  const calls: ChatInput[] = [];
  const provider: Provider = {
    name: 'Fake', model: 'fake-1', callsLeft: () => 100,
    async chat(input) {
      calls.push({ ...input, messages: [...input.messages] });
      const a = answers[Math.min(calls.length, answers.length) - 1]!;
      if (a instanceof Error) throw a;
      return { text: typeof a === 'function' ? a(input) : a, tokens: { input: 100, output: 20 } };
    },
  };
  return { provider, calls };
}
