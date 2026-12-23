/** Shared state and small DOM helpers. Run data is always inserted as text, never as markup. */
export const AGENTS = ['Hunter', 'Investigator', 'Fixer', 'Judge', 'Reporter'];
export const READY = 'ready for human review';
export const state = { run: undefined, times: [], start: 0, end: 1, now: 1, selectedCase: undefined };

export const byId = id => document.getElementById(id);

function fill(node, attributes, children) {
  for (const [name, value] of Object.entries(attributes ?? {})) {
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (value === true) node.setAttribute(name, '');
    else if (value !== undefined && value !== false) node.setAttribute(name, value);
  }
  node.append(...children.flat().filter(child => child !== undefined && child !== null && child !== false));
  return node;
}
export const el = (tag, attributes, ...children) => fill(document.createElement(tag), attributes, children);
export const svg = (tag, attributes, ...children) =>
  fill(document.createElementNS('http://www.w3.org/2000/svg', tag), attributes, children);

const clockFormat = new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit' });
const secondFormat = new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dayFormat = new Intl.DateTimeFormat([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const clock = time => clockFormat.format(time);
export const clockSeconds = time => secondFormat.format(time);
export const day = time => dayFormat.format(time);
export const number = value => Number(value).toLocaleString();
export const plural = (count, one, many = one + 's') => `${number(count)} ${count === 1 ? one : many}`;

export function duration(milliseconds) {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  if (hours) return `${hours}h ${minutes}m`;
  return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

/** Number of events recorded at or before a time. */
export function countUntil(time) {
  let low = 0;
  let high = state.times.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (state.times[middle] <= time) low = middle + 1;
    else high = middle;
  }
  return low;
}

const KEY_STEPS = new Set(['discovery', 'isolation', 'repair', 'quality-gate', 'verdict', 'recovery', 'shift']);
export const isMoment = event => KEY_STEPS.has(event.step);
const PROBLEMS = new Set(['timeout', 'error', 'failed', 'deferred', 'unconfirmed', 'rejected', 'interrupted']);
export const isProblem = event => PROBLEMS.has(event.outcome);
export const caseOf = event => state.run.cases.find(item => item.id === event.caseId);
export const experimentOf = event => state.byEvidence.get(event.artifact);

/** External services are not agents; use only recorded events, never an assumed result. */
export const hasTargetWorkflow = run => run.targetGateConfigured === true || (run.events ?? []).some(event => event.step === 'quality-gate');
export const safePullRequest = url => typeof url === 'string' && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/[1-9]\d*$/.test(url) ? url : undefined;

/** Repair-start boundaries prevent a later attempt inheriting an earlier attempt's gate. */
export function attemptEvents(run, caseId, attempt) {
  const events = (run.events ?? []).filter(event => event.caseId === caseId);
  const starts = events.flatMap((event, index) => event.step === 'repair' && event.outcome === 'started' ? [index] : []);
  const start = starts.find(index => Number(/\battempt (\d+)\b/i.exec(events[index].message ?? '')?.[1]) === attempt);
  if (start === undefined) return [];
  return events.slice(start, starts.find(index => index > start) ?? events.length);
}

export function workflowFor(run, caseId, attempt) {
  const events = attempt === undefined
    ? (run.events ?? []).filter(event => caseId === undefined || event.caseId === caseId)
    : attemptEvents(run, caseId, attempt);
  const gateEvent = events.findLast(event => event.step === 'quality-gate');
  const outcomes = { started: 'pending', passed: 'passed', failed: 'failed', unavailable: 'unavailable' };
  const url = events.findLast(event => event.step === 'quality-gate' && safePullRequest(event.pullRequest))?.pullRequest;
  return {
    tirion: events.some(event => event.agent === 'Fixer' && event.step === 'repair' && event.outcome === 'started'),
    gate: gateEvent ? (Object.hasOwn(outcomes, gateEvent.outcome) ? outcomes[gateEvent.outcome] : 'other') : 'not recorded',
    gateEvent,
    pullRequest: safePullRequest(url),
  };
}

/**
 * Replay pace. Half of the replay follows the clock. The other half goes to the busy steps,
 * so six hours of steady hunting do not hide a repair that took a minute.
 */
function measurePace() {
  const busy = state.run.events.map(event => event.agent !== 'Hunter' || isMoment(event) ? 1 : 0);
  const total = busy.reduce((sum, value) => sum + value, 0) || 1;
  let seen = 0;
  const points = busy.map((value, index) => {
    seen += value;
    return { time: state.times[index], share: ((state.times[index] - state.start) / (state.end - state.start) + seen / total) / 2 };
  });
  return [{ time: state.start, share: 0 }, ...points, { time: state.end, share: 1 }];
}
function convert(value, from, to) {
  const next = Math.max(1, state.pace.findIndex(point => point[from] >= value));
  const [before, after] = [state.pace[next - 1], state.pace[next]];
  const span = after[from] - before[from];
  return span > 0 ? before[to] + (value - before[from]) / span * (after[to] - before[to]) : after[to];
}
export const shareAt = time => convert(time, 'time', 'share');
export const timeAt = share => share >= 1 ? state.end : convert(share, 'share', 'time');

const ORDER_WORDS = { original: 'the original order', reverse: 'reverse order', seeded: 'a shuffled order', custom: 'a hand-picked order' };
export const orderWords = order => ORDER_WORDS[order] ?? order;

function describeExperiment(event) {
  if (event.outcome === 'started') {
    const [, order, suite] = event.message.split(' ');
    return `Running ${suite === 'full' ? 'the full suite' : suite ?? 'tests'} in ${orderWords(order)}`;
  }
  const counts = event.message.split(' · ')[1] ?? event.message;
  return event.outcome === 'completed' ? `Finished with ${counts}` : `Stopped with ${event.outcome}, ${counts}`;
}
const describeModel = event => event.outcome === 'recorded' ? event.message : 'The AI model was unavailable, so work carried on without its comment';
const DESCRIPTIONS = {
  experiment: describeExperiment,
  'model-tool': describeModel,
  discovery: event => `Caught a flaky test: ${event.message.split('::').slice(1).join('::')}`,
  isolation: event => event.outcome === 'confirmed' ? `Confirmed: ${event.message.toLowerCase()}` : event.message,
  repair: event => `Asked Tirion for a repair, ${event.message.replace('Tirion ', '')}`,
  'quality-gate': event => event.outcome === 'started' ? 'Checking the candidate with the target SonarQube gate' : `Target SonarQube ${event.outcome}: ${event.message}`,
  verdict: event => (event.outcome === READY ? 'Passed the patch for human review: ' : `Patch ${event.outcome}: `) + event.message,
  recovery: event => `Recovered after a restart: ${event.message}`,
  'case-report': event => `Updated the report: ${event.message}`,
};
export function describe(event) {
  if (event.step === 'shift') return event.outcome === 'started' ? `Shift started. ${event.message}` : `Shift ${event.outcome} with ${event.message}`;
  return DESCRIPTIONS[event.step]?.(event) ?? event.message;
}

export function useRun(run) {
  state.run = run;
  state.times = run.events.map(event => Date.parse(event.timestamp));
  state.start = Date.parse(run.startedAt);
  // A resumed run keeps its earlier finish time until it ends, so the last event can be later.
  state.end = Math.max(state.start + 1, Date.parse(run.finishedAt ?? run.startedAt), state.times.at(-1) ?? 0);
  state.pace = measurePace();
  state.byEvidence = new Map(run.experiments.map(item => [item.evidence, item]));
  state.byExperiment = new Map(run.experiments.map(item => [item.id, item]));
}
export const isLive = () => state.run.status === 'running';
