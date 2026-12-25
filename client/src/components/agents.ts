import type { AgentId } from '../../../shared/types.ts';

export const AGENTS: Record<AgentId, { name: string; color: string }> = {
  analyzer: { name: 'Constraint Analyzer', color: '#7a4a9e' },
  planner: { name: 'Itinerary Planner', color: '#20419a' },
  optimizer: { name: 'Budget Optimizer', color: '#8a5a00' },
  reviewer: { name: 'Final Reviewer', color: '#0b7a7a' },
  code: { name: 'Code check', color: '#4a5f75' },
};
