import { LANDMARKS } from '../data/landmarks.ts';
import { parseAnswer } from '../llm/json.ts';
import type { ChatInput, Provider } from '../llm/provider.ts';
import { buildSystem, section } from '../prompts/base.ts';
import { scannerSchema, type ScannerOutput } from '../prompts/schemas.ts';
import { TEMPLATES } from '../prompts/templates.ts';

export async function identifyLandmark(provider: Provider, image: NonNullable<ChatInput['image']>): Promise<ScannerOutput> {
  const schema = scannerSchema(LANDMARKS.map((l) => l.id));
  const answer = await provider.chat({
    system: buildSystem(TEMPLATES.scanner, schema, 'few'), image,
    messages: [{ role: 'user', content: `${section('landmarks', LANDMARKS.map((l) => `${l.id}: ${l.name}, ${l.city}`).join('\n'))}\n\nWhich landmark is in this photo?` }],
  });
  const parsed = parseAnswer(answer.text, schema);
  if (!parsed.ok) throw new Error('The AI answer could not be read. Choose the landmark yourself.');
  return parsed.value;
}
