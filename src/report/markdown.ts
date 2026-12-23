export interface ShiftEvent {
  seq: number;
  timestamp: string;
  runId: string;
  agent: string;
  step: string;
  outcome: string;
  message: string;
  caseId?: string;
  artifact?: string;
  qualityGate?: string;
  pullRequest?: string;
}
export interface ReportExperiment {
  id: string;
  agent: string;
  order: string;
  actualOrder: string[];
  suite?: string;
  seed?: number;
  durationMs: number;
  exitReason: string;
  evidence: string;
  workspace?: 'target' | 'patched';
  tests: { id: string; suite: string; fullName: string; status: string; failure?: string }[];
}
export interface ReportCase {
  id: string;
  testId: string;
  suite: string;
  fullName: string;
  status: string;
  reason: string;
  passId: string;
  failId: string;
  aloneId?: string;
  cause?: string;
  sourceUrl?: string;
  repairs: {
    attempt: number;
    status: string;
    reason: string;
    diff?: string;
    experimentIds: string[];
    qualityGate: string;
    pullRequest?: string;
    patchFingerprint?: string;
    tirionEvidenceHash?: string;
  }[];
}
export interface ReportSummary {
  runId: string;
  status: string;
  startedAt: string;
  finishedAt?: string;
  deadline: string;
  target: { revision: string; jestVersion: string; lockfileHash: string };
  experiments: ReportExperiment[];
  cases: ReportCase[];
  events: ShiftEvent[];
  modelRequests: number;
  tirionAttempts?: number;
  usage?: { inputTokens: number; outputTokens: number };
}

const safe = (value: string) => value.replace(/\s+/g, ' ').replace(/[<>&]/g, character => (
  character === '<' ? '&lt;' : character === '>' ? '&gt;' : '&amp;'
)).replace(/[[\]|`*_]/g, '\\$&');
const pathLink = (path: string, label: string) => /^evidence\/[a-zA-Z0-9._-]+$/.test(path) ? '[' + safe(label) + '](' + path + ')' : safe(label);
const duration = (milliseconds: number) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return Math.floor(seconds / 3600) + 'h ' + Math.floor(seconds / 60) % 60 + 'm ' + seconds % 60 + 's';
};

export function renderReport(summary: ReportSummary): string {
  const { experiments, cases, events, target } = summary;
  const byId = new Map(experiments.map(item => [item.id, item]));
  const executed = experiments.flatMap(item => item.tests.filter(test => test.status === 'passed' || test.status === 'failed'));
  const ready = cases.filter(item => item.status === 'ready for human review');
  const pending = cases.filter(item => item.status !== 'ready for human review' && item.status !== 'observed');
  const observed = cases.filter(item => item.status === 'observed');
  const elapsed = duration(Date.parse(summary.finishedAt ?? events.at(-1)?.timestamp ?? summary.startedAt) - Date.parse(summary.startedAt));
  const usage = summary.usage ? summary.usage.inputTokens + ' input, ' + summary.usage.outputTokens + ' output' : 'unknown';
  const lines = [
    '# Flaky Blinders morning report', '',
    '**' + safe(summary.status) + '** · ' + elapsed + ' · run ' + safe(summary.runId),
    'Started ' + safe(summary.startedAt) + ' · deadline ' + safe(summary.deadline) + ' · [event log](events.jsonl)', '',
    'Target revision `' + safe(target.revision) + '` · Jest ' + safe(target.jestVersion),
    'Lockfile fingerprint `' + safe(target.lockfileHash) + '`', '',
    '## Review queue', '',
    '- ' + ready.length + ' patches ready for human review.',
    '- ' + pending.length + ' actively investigated cases still open.',
    '- ' + observed.length + ' mixed outcomes awaiting isolated reproduction.', '',
  ];
  for (const finding of [...ready, ...pending]) {
    lines.push('### ' + safe(finding.fullName), '', '**' + safe(finding.status) + '** · ' + safe(finding.reason));
    if (finding.cause) lines.push(safe(finding.cause) + '.');
    if (finding.sourceUrl && /^https:\/\/github\.com\//.test(finding.sourceUrl)) {
      lines.push('[Test source](' + finding.sourceUrl + ')');
    }
    lines.push('', '| Reproduction | Exact executed order | Evidence |', '| --- | --- | --- |');
    for (const [label, id] of [['Passing control', finding.passId], ['Failure', finding.failId], ['Isolated', finding.aloneId]] as const) {
      const experiment = id && byId.get(id);
      if (experiment) lines.push('| ' + label + ' | ' + experiment.actualOrder.map(safe).join(' → ') + ' | ' + pathLink(experiment.evidence, experiment.id) + ' |');
    }
    const failure = byId.get(finding.failId)?.tests.find(item => item.id === finding.testId)?.failure;
    if (failure) lines.push('', 'Failure · ' + safe(failure));
    lines.push('');
    for (const repair of finding.repairs) {
      const refs = repair.experimentIds.map(id => {
        const experiment = byId.get(id);
        return experiment ? pathLink(experiment.evidence, id) : safe(id);
      });
      lines.push('- Attempt ' + repair.attempt + ' · **' + safe(repair.status) + '** · ' + safe(repair.reason));
      if (repair.diff) lines.push('  - ' + pathLink(repair.diff, 'Review diff'));
      if (refs.length) lines.push('  - Before and after evidence · ' + refs.join(', '));
      lines.push('  - ' + safe(repair.qualityGate));
      if (repair.pullRequest && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/[1-9]\d*$/.test(repair.pullRequest)) {
        lines.push('  - [Review draft pull request](' + repair.pullRequest + ')');
      }
    }
    lines.push('');
  }
  if (observed.length) {
    lines.push('## Awaiting reproduction', '', ...observed.map(item => '- ' + safe(item.fullName) + ' · ' + safe(item.suite)), '');
  }
  lines.push(
    '## Totals', '',
    '- Distinct tests: ' + new Set(executed.map(test => test.id)).size + ' unique executed test IDs.',
    '- Executions: ' + executed.length + ' passed or failed outcomes across ' + experiments.length + ' experiment records.',
    '- Inconsistent tests: ' + cases.length + ' cases on the pinned original revision.',
    '- Confirmed order dependencies: ' + cases.filter(item => item.cause).length + '.',
    '- Tirion attempts: ' + (summary.tirionAttempts ?? 0) + '.',
    '- Recoveries: ' + events.filter(item => item.step === 'recovery').length + ' recovery events.',
    '- Omega model requests: ' + summary.modelRequests + ' · token usage: ' + usage + '.', '',
    '## Experiment evidence', '',
    '| Experiment | Roles / order | Passed | Failed | Result |', '| --- | --- | ---: | ---: | --- |',
  );
  for (const experiment of experiments) {
    const passed = experiment.tests.filter(item => item.status === 'passed').length;
    const failed = experiment.tests.filter(item => item.status === 'failed').length;
    lines.push('| ' + pathLink(experiment.evidence, experiment.id) + ' | ' +
      safe([experiment.agent, experiment.workspace, experiment.order, experiment.suite, experiment.seed].filter(value => value !== undefined).join(' · ')) +
      ' | ' + passed + ' | ' + failed + ' | ' + safe(experiment.exitReason) + ' · ' + experiment.durationMs + ' ms |');
  }
  return lines.join('\n') + '\n';
}
