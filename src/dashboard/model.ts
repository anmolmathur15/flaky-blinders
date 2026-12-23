import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { ReportCase, ReportExperiment, ShiftEvent } from '../report/markdown.js';
import { outcome } from '../runtime/evidence.js';

type Repair = ReportCase['repairs'][number];
type SourceExperiment = ReportExperiment & { caseId?: string };

/** The parts of a run the dashboard reads. Machine paths and configuration stay on disk. */
interface RunSource {
  source: 'checkpoint' | 'evidence';
  status: string;
  startedAt: string;
  finishedAt?: string;
  deadline?: string;
  revision?: string;
  jestVersion?: string;
  modelRequests?: number;
  tirionAttempts: number;
  usage?: { inputTokens: number; outputTokens: number };
  experiments: SourceExperiment[];
  cases: ReportCase[];
  events: ShiftEvent[];
  /** Only the presence of the target gate is exposed, never its configuration. */
  targetGateConfigured?: boolean;
}

export interface DashboardExperiment {
  id: string; agent: string; order: string; suite?: string; seed?: number; workspace: string; caseId?: string;
  durationMs: number; exitReason: string; evidence: string; passed: number; failed: number;
  /** One character per known test: P passed, F failed, S skipped, "." not part of this experiment. */
  results: string;
  /** Positions in the test list, kept for experiments that belong to a case. */
  executed?: number[];
}
export interface DashboardRepair extends Repair { diffText?: string }
export interface DashboardCase extends Omit<ReportCase, 'repairs'> {
  repairs: DashboardRepair[];
  failure?: string;
}
export interface DashboardRun extends Omit<RunSource, 'experiments' | 'cases'> {
  runId: string;
  sampleNote?: string;
  tests: { id: string; suite: string; name: string }[];
  experiments: DashboardExperiment[];
  cases: DashboardCase[];
}

const RUN_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,80}$/;
const DIFF_PATH = /^evidence\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.diff$/;
const RESULT_CODE: Record<string, string> = { passed: 'P', failed: 'F' };

export const isRunId = (value: string): boolean => RUN_ID.test(value);

function readOptional(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

function parseEvents(text: string): ShiftEvent[] {
  const lines = text.split('\n').filter(line => line.trim());
  return lines.flatMap((line, index) => {
    try {
      return [JSON.parse(line) as ShiftEvent];
    } catch (error) {
      // A log copied during a write can end in a partial line.
      if (index === lines.length - 1) return [];
      throw error;
    }
  });
}

function experimentFromEvents(dir: string, finished: ShiftEvent, started?: ShiftEvent): SourceExperiment {
  const evidence = finished.artifact ?? '';
  const id = basename(evidence, '.json');
  const [, order = 'unknown', suite] = (started?.message ?? '').split(' ');
  const saved = readOptional(join(dir, 'evidence', id + '.json'));
  const result = saved ? JSON.parse(saved) as Partial<ReportExperiment> : {};
  return {
    id, agent: finished.agent, order, suite: suite === 'full' ? undefined : suite,
    caseId: finished.caseId, evidence, workspace: 'target',
    actualOrder: result.actualOrder ?? [], tests: result.tests ?? [],
    durationMs: result.durationMs ?? (started ? Date.parse(finished.timestamp) - Date.parse(started.timestamp) : 0),
    exitReason: result.exitReason ?? finished.outcome,
  };
}

function collectExperiments(dir: string, events: ShiftEvent[]): SourceExperiment[] {
  const started = new Map<string, ShiftEvent>();
  const found = new Map<string, SourceExperiment>();
  for (const event of events) {
    if (event.step === 'experiment' && event.outcome === 'started') started.set(event.message.split(' ')[0], event);
    const finished = event.step === 'experiment' || event.step === 'recovery';
    if (!finished || !event.artifact || !/^evidence\/[a-f0-9]+\.json$/.test(event.artifact)) continue;
    const item = experimentFromEvents(dir, event, started.get(basename(event.artifact, '.json')));
    found.set(item.id, item);
  }
  return [...found.values()];
}

/** Match a verdict to its checks. The Judge runs one baseline order, then five orders on the patched copy. */
function verificationIds(finding: ReportCase, checks: SourceExperiment[], baselineId: string): string[] {
  if (checks.length !== 6) return checks.map(item => item.id);
  const [unseen, ...patched] = checks;
  for (const item of patched) item.workspace = 'patched';
  const before = [finding.failId, finding.passId, finding.aloneId ?? '', baselineId, unseen.id];
  return patched.flatMap((item, index) => [before[index], item.id]);
}

function applyIsolation(finding: ReportCase, event: ShiftEvent, trials: SourceExperiment[]): void {
  finding.aloneId = trials[0]?.id;
  if (event.outcome !== 'confirmed') {
    finding.status = 'needs review';
    finding.reason = event.message;
    return;
  }
  finding.status = 'confirmed';
  finding.cause = event.message;
  finding.reason = 'Reduced passing and failing orders each reproduced in a fresh Jest process.';
  finding.passId = trials.at(-2)?.id ?? finding.passId;
  finding.failId = trials.at(-1)?.id ?? finding.failId;
}

function openCase(event: ShiftEvent, baseline: SourceExperiment, current?: SourceExperiment): ReportCase {
  const separator = event.message.indexOf('::');
  const failedNow = current ? outcome(current, event.message) === 'failed' : true;
  const currentId = current?.id ?? '';
  return {
    id: event.caseId ?? event.message, testId: event.message, suite: event.message.slice(0, separator),
    fullName: event.message.slice(separator + 2), status: 'observed',
    reason: 'Mixed outcomes recorded on unchanged code. Awaiting isolated reproduction.',
    passId: failedNow ? baseline.id : currentId, failId: failedNow ? currentId : baseline.id, repairs: [],
  };
}

/** Rebuild the cases from the published log when the private checkpoint is not available. */
function collectCases(events: ShiftEvent[], experiments: SourceExperiment[]): ReportCase[] {
  const byEvidence = new Map(experiments.map(item => [item.evidence, item]));
  const cases = new Map<string, ReportCase>();
  const trials = new Map<string, SourceExperiment[]>();
  const add = (key: string, item: SourceExperiment) => trials.set(key, [...(trials.get(key) ?? []), item]);
  const handlers: Record<string, (event: ShiftEvent, finding: ReportCase) => void> = {
    isolation: (event, finding) => applyIsolation(finding, event, trials.get('Investigator' + finding.id) ?? []),
    verdict: (event, finding) => {
      const key = 'Judge' + finding.id;
      finding.repairs.push({
        attempt: finding.repairs.length + 1, status: event.outcome, reason: event.message, diff: event.artifact,
        qualityGate: event.qualityGate ?? 'Target SonarQube unavailable', pullRequest: event.pullRequest,
        experimentIds: verificationIds(finding, trials.get(key) ?? [], experiments[0]?.id ?? ''),
      });
      trials.delete(key);
      if (event.outcome === 'ready for human review') Object.assign(finding, { status: event.outcome, reason: event.message });
    },
    'case-report': (event, finding) => {
      const status = event.message.split(' · ')[0];
      if (status === finding.status) return;
      finding.status = status;
      const lastRepair = finding.repairs.at(-1);
      if (lastRepair) {
        finding.reason = lastRepair.reason.startsWith('Jest verification passed.')
          ? lastRepair.reason
          : 'Confirmed order dependency. No candidate satisfied all checks within the repair budget.';
      }
    },
  };
  for (const event of events) {
    if (!event.caseId) continue;
    const experiment = byEvidence.get(event.artifact ?? '');
    if (event.step === 'discovery') {
      cases.set(event.caseId, openCase(event, experiments[0], experiment));
      continue;
    }
    if (experiment) add(event.agent + event.caseId, experiment);
    const finding = cases.get(event.caseId);
    if (finding) handlers[event.step]?.(event, finding);
  }
  return [...cases.values()];
}

/** The log does not count model requests, but the morning report beside it does. */
function reportedUsage(dir: string): Pick<RunSource, 'modelRequests' | 'usage'> {
  const report = readOptional(join(dir, 'report.md')) ?? '';
  const requests = /Omega model requests: (\d+)/.exec(report);
  const tokens = /token usage: (\d+) input, (\d+) output/.exec(report);
  return {
    modelRequests: requests ? Number(requests[1]) : undefined,
    usage: tokens ? { inputTokens: Number(tokens[1]), outputTokens: Number(tokens[2]) } : undefined,
  };
}

function fromLog(dir: string, events: ShiftEvent[]): RunSource {
  if (!events.length) throw new Error('The event log is empty');
  const experiments = collectExperiments(dir, events);
  const last = events.at(-1)!;
  const ended = last.step === 'shift' && last.outcome !== 'started';
  const pinned = /^Pinned ([a-f0-9]+) .*Jest (\S+)$/.exec(events[0].message);
  return {
    source: 'evidence', status: ended ? last.outcome : 'log ends early', startedAt: events[0].timestamp,
    finishedAt: ended ? last.timestamp : undefined, revision: pinned?.[1], jestVersion: pinned?.[2],
    tirionAttempts: events.filter(item => item.step === 'repair' && item.outcome === 'started').length,
    experiments, cases: collectCases(events, experiments), events, ...reportedUsage(dir),
  };
}

function fromCheckpoint(text: string): RunSource {
  const state = JSON.parse(text);
  return {
    source: 'checkpoint', status: state.status, startedAt: state.startedAt, finishedAt: state.finishedAt, deadline: state.deadline,
    revision: state.target?.revision, jestVersion: state.target?.jestVersion, modelRequests: state.modelRequests,
    targetGateConfigured: Boolean(state.config?.sonar),
    tirionAttempts: state.tirionAttempts ?? 0, usage: state.unreportedUsage ? undefined : state.usage,
    experiments: state.experiments, cases: state.cases, events: state.events,
  };
}

function readSource(dir: string, evidenceOnly: boolean): RunSource {
  const checkpoint = evidenceOnly ? undefined : readOptional(join(dir, 'checkpoint.json'));
  if (checkpoint) return fromCheckpoint(checkpoint);
  const log = readOptional(join(dir, 'events.jsonl'));
  if (log === undefined) throw new Error(evidenceOnly ? `Missing required events.jsonl in ${dir}` : 'No events.jsonl or checkpoint.json in this run');
  return fromLog(dir, parseEvents(log));
}

function compactExperiment(item: SourceExperiment, positions: Map<string, number>, finish?: ShiftEvent): DashboardExperiment {
  const results = new Array<string>(positions.size).fill('.');
  for (const test of item.tests) results[positions.get(test.id)!] = RESULT_CODE[test.status] ?? 'S';
  // Without evidence files the log still records how many tests passed and failed.
  const words = (finish?.message ?? '').split(/[ ,]/);
  const logged = (label: string) => words.includes(label) ? Number(words[words.indexOf(label) - 1]) : 0;
  const count = (code: string, label: string) => item.tests.length
    ? results.filter(value => value === code).length : logged(label);
  return {
    id: item.id, agent: item.agent, order: item.order, suite: item.suite, seed: item.seed,
    workspace: item.workspace ?? 'target', caseId: item.caseId, durationMs: item.durationMs,
    exitReason: item.exitReason, evidence: item.evidence, results: results.join(''),
    passed: count('P', 'passed'), failed: count('F', 'failed'),
    executed: item.caseId ? item.actualOrder.map(id => positions.get(id)!) : undefined,
  };
}

function detailCase(dir: string, finding: ReportCase, experiments: Map<string, SourceExperiment>): DashboardCase {
  const failure = experiments.get(finding.failId)?.tests.find(test => test.id === finding.testId)?.failure;
  return {
    id: finding.id, testId: finding.testId, suite: finding.suite, fullName: finding.fullName, status: finding.status,
    reason: finding.reason, passId: finding.passId, failId: finding.failId, aloneId: finding.aloneId,
    cause: finding.cause, sourceUrl: finding.sourceUrl, failure,
    repairs: finding.repairs.map(repair => ({
      ...repair, diffText: repair.diff && DIFF_PATH.test(repair.diff) ? readOptional(join(dir, repair.diff)) : undefined,
    })),
  };
}

export function loadRun(runsDir: string, runId: string, options: { evidenceOnly?: boolean } = {}): DashboardRun {
  if (!isRunId(runId)) throw new Error('Invalid run ID');
  const dir = join(runsDir, runId);
  const { experiments, cases, ...summary } = readSource(dir, options.evidenceOnly === true);
  const tests = new Map<string, DashboardRun['tests'][number]>();
  for (const test of experiments.flatMap(item => item.tests)) {
    if (!tests.has(test.id)) tests.set(test.id, { id: test.id, suite: test.suite, name: test.fullName });
  }
  const positions = new Map([...tests.keys()].map((id, index) => [id, index]));
  const byId = new Map(experiments.map(item => [item.id, item]));
  const finishes = new Map(summary.events.filter(event => event.artifact && event.outcome !== 'started' && event.step !== 'discovery')
    .map(event => [event.artifact, event]));
  const sample = options.evidenceOnly ? undefined : readOptional(join(dir, 'sample.json'));
  return {
    ...summary, runId, sampleNote: sample ? String(JSON.parse(sample).note) : undefined,
    tests: [...tests.values()],
    experiments: experiments.map(item => compactExperiment(item, positions, finishes.get(item.evidence))),
    cases: cases.map(finding => detailCase(dir, finding, byId)),
  };
}

const startCache = new Map<string, number>();
/** Copied folders lose their dates, so the first log entry says when a run began. */
function startOf(dir: string): number {
  const known = startCache.get(dir);
  if (known) return known;
  const stamp = /"timestamp":"([^"]+)"/.exec(readOptional(join(dir, 'events.jsonl')) ?? '');
  const start = stamp ? Date.parse(stamp[1]) : 0;
  startCache.set(dir, start);
  return start;
}

/** Newest first. */
export function listRuns(runsDir: string): string[] {
  if (!existsSync(runsDir)) return [];
  return readdirSync(runsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && isRunId(entry.name))
    .map(entry => entry.name)
    .filter(name => ['checkpoint.json', 'events.jsonl'].some(file => existsSync(join(runsDir, name, file))))
    .sort((a, b) => startOf(join(runsDir, b)) - startOf(join(runsDir, a)) || b.localeCompare(a));
}
