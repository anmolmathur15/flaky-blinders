import { createHash } from 'node:crypto';
import type { ReportExperiment } from '../report/markdown.js';

export function idFor(...parts: string[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 20);
}

export function outcome(experiment: ReportExperiment, id: string): string | undefined {
  if (experiment.exitReason !== 'completed' || !experiment.actualOrder.includes(id)) return undefined;
  const matches = experiment.tests.filter(test => test.id === id);
  return matches.length === 1 ? matches[0].status : undefined;
}

export function compareExperiment(before: ReportExperiment, after: ReportExperiment, testId: string): string[] {
  const problems: string[] = [];
  if (after.exitReason !== 'completed') problems.push('Patched experiment did not complete');
  if (JSON.stringify(before.actualOrder) !== JSON.stringify(after.actualOrder)) problems.push('Actual executed order changed');
  if (outcome(after, testId) !== 'passed') problems.push('Target test did not pass');
  const current = new Map(after.tests.map(test => [test.id, test.status]));
  if (current.size !== after.tests.length || after.tests.length !== before.tests.length) problems.push('Test identities or count changed');
  for (const test of before.tests) {
    const status = current.get(test.id);
    if (!status || (status !== test.status && status !== 'passed')) problems.push(`New regression or missing test: ${test.id}`);
  }
  return problems;
}

export function prefixThrough(experiment: ReportExperiment, testId: string): string[] {
  const index = experiment.actualOrder.indexOf(testId);
  const suite = experiment.tests.find(test => test.id === testId)?.suite;
  return index < 0 ? [] : experiment.actualOrder.slice(0, index + 1).filter(id => id.startsWith(`${suite}::`));
}
