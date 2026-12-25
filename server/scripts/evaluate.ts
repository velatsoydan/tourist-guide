import { CASES, scoreCase } from '../src/agents/lab.ts';
import { benchmark } from '../src/benchmark.ts';

const b = await benchmark(1000);
const pct = (n: number) => `${((n / b.trips) * 100).toFixed(1)}%`;
console.log(`Random trips: ${b.trips} (${(b.ms / 1000).toFixed(1)} s, demo mode without AI)`);
console.log(`Valid plans, random suitable places without checks: ${pct(b.unchecked)}`);
console.log(`Valid plans, full agent workflow:                   ${pct(b.pipeline)}`);
console.log(`Workflow plans with a stop on every day:            ${pct(b.everyDayPlanned)}\n`);
const rules = await Promise.all(CASES.map((c) => scoreCase(null, c.id, 'rules')));
console.log(`Note analysis with keyword rules: ${rules.filter((r) => r.correct).length} of ${rules.length} test notes correct`);
for (const r of rules) console.log(`  ${r.correct ? 'ok  ' : 'miss'} ${r.caseId}`);
