import { READY, byId, clock, countUntil, day, duration, el, hasTargetWorkflow, isLive, number, orderWords, plural, safePullRequest, state, workflowFor } from './core.js';

const RESULT = { P: ['passed', 'Passed'], F: ['failed', 'Failed'], S: ['missing', 'Skipped'], '.': ['missing', 'Not run'] };
const resultOf = (experiment, testIndex) => RESULT[experiment?.results[testIndex] ?? '.'];
const badge = ([kind, label]) => el('span', { class: `badge ${kind}` }, label);
const testIndex = finding => state.run.tests.findIndex(test => test.id === finding.testId);
const caseEvents = (finding, step) => state.run.events.filter(event => event.caseId === finding.id && event.step === step);

function statusKind(status) {
  if (status === READY) return 'passed';
  return status === 'observed' ? 'missing' : 'open';
}
const STATUS_WORDS = { [READY]: 'Ready for your review', 'needs review': 'Needs a person', observed: 'Seen, not investigated', confirmed: 'Cause confirmed', rejected: 'Rejected', error: 'Tirion error' };
const statusWords = status => STATUS_WORDS[status] ?? status;

function longestSilence() {
  const points = [state.start, ...state.times, state.end];
  return points.slice(1).reduce((longest, time, index) => Math.max(longest, time - points[index]), 0);
}

function drawTotals() {
  const { run } = state;
  const executions = run.experiments.reduce((sum, item) => sum + item.passed + item.failed, 0);
  const tokens = run.usage && `${number(run.usage.inputTokens)} in, ${number(run.usage.outputTokens)} out`;
  const totals = [
    ['Time worked', duration(state.end - state.start)],
    ['Longest silence', duration(longestSilence())],
    ['Different tests', number(run.tests.length)],
    ['Test results', number(executions)],
    ['Tirion attempts', number(run.tirionAttempts)],
    ['Restarts survived', number(run.events.filter(event => event.step === 'recovery' && event.outcome === 'resumed').length)],
    ['AI requests', run.modelRequests === undefined ? 'Not in the log' : number(run.modelRequests)],
    ['AI tokens', tokens ?? 'Unknown'],
  ];
  byId('totals').replaceChildren(...totals.map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, value))));
  const revision = run.revision ? `, target revision ${run.revision.slice(0, 7)}` : '';
  byId('edition').textContent = `${day(state.end)}. Shift ${run.status}, ${clock(state.start)} to ${clock(state.end)}${revision}`;
}

const rank = finding => {
  if (finding.status === READY) return 0;
  return finding.status === 'observed' ? 2 : 1;
};
const sortedCases = () => [...state.run.cases].sort((a, b) => rank(a) - rank(b));

function drawQueue() {
  const cases = sortedCases();
  const main = cases.filter(item => rank(item) < 2);
  const observed = cases.filter(item => rank(item) === 2);
  const tab = finding => el('button', {
    type: 'button', role: 'tab', id: `tab-${finding.id}`, 'aria-controls': 'case',
    'aria-selected': String(finding.id === state.selectedCase), tabindex: finding.id === state.selectedCase ? '0' : '-1',
    onclick: () => selectCase(finding.id), onkeydown: event => moveTab(event, cases),
  }, el('b', {}, finding.fullName), el('span', { class: `badge ${statusKind(finding.status)}` }, statusWords(finding.status)));
  byId('queue').replaceChildren(
    ...main.map(tab),
    ...(observed.length ? [el('details', { open: observed.some(item => item.id === state.selectedCase) }, el('summary', {}, `${plural(observed.length, 'more flaky test')} seen, not investigated`), observed.map(tab))] : []));
}

function moveTab(event, cases) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const position = cases.findIndex(item => item.id === state.selectedCase);
  const next = cases[(position + step + cases.length) % cases.length];
  selectCase(next.id);
  byId(`tab-${next.id}`).focus();
}

export function selectCase(id) {
  state.selectedCase = id;
  drawQueue();
  drawCase();
}

function chips(finding, view) {
  const experiment = state.byExperiment.get(finding[view]);
  const order = experiment?.executed ?? [];
  const target = testIndex(finding);
  if (!order.length) return [el('p', {}, `This outcome came from ${experiment ? orderWords(experiment.order) : 'a run'} across many tests, and no shorter order was confirmed.`)];
  const others = ['passId', 'failId'].flatMap(key => state.byExperiment.get(finding[key])?.executed ?? []);
  const absent = [...new Set(others)].filter(index => !order.includes(index));
  const name = index => state.run.tests[index].name;
  const before = order.slice(0, -1);
  const result = resultOf(experiment, target);
  const ghosts = absent.slice(0, 6).map(index => el('li', { class: 'ghost' }, el('small', {}, 'Left out'), name(index)));
  const earlier = before.slice(-8).map((index, position) => el('li', {}, el('small', {}, `Runs ${before.length > 8 ? before.length - 7 + position : position + 1}`), name(index)));
  const verdict = el('li', { class: `target ${result[0]}` }, el('small', {}, before.length ? 'Then runs' : 'Runs alone'), name(target), badge(result));
  return [
    before.length > 8 && el('p', {}, `Showing the last 8 of ${before.length} tests that run first.`),
    el('ol', { class: 'chain' }, ghosts, earlier, verdict),
  ];
}

function orderSwitch(finding) {
  const views = [['passId', 'Order that passes'], ['failId', 'Order that fails'], ['aloneId', 'On its own']].filter(([key]) => finding[key]);
  const stage = el('div', { class: 'stage', 'aria-live': 'polite' });
  const buttons = views.map(([key, label]) => el('button', { type: 'button', onclick: () => show(key) }, label));
  function show(key) {
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(views[index][0] === key)));
    stage.replaceChildren(...chips(finding, key).filter(Boolean));
  }
  show('failId');
  return el('section', {}, el('h4', {}, 'Change the order, change the result'), el('div', { class: 'switch', role: 'group', 'aria-label': 'Test order' }, buttons), stage);
}

function narrowing(finding) {
  const target = testIndex(finding);
  const trials = state.run.experiments.filter(item => item.caseId === finding.id && item.agent === 'Investigator' && item.executed?.length);
  if (!trials.length) return undefined;
  const longest = Math.max(...trials.map(item => item.executed.length));
  const rows = trials.map(item => {
    const result = resultOf(item, target);
    return el('button', { type: 'button', class: 'trial', onclick: () => showExperiment(item) },
      el('span', { class: 'trial-size' }, plural(item.executed.length, 'test')),
      el('span', { class: 'trial-bar' }, el('i', { class: result[0], style: `width:${item.executed.length / longest * 100}%` })),
      el('span', {}, result[1]));
  });
  return el('section', {}, el('h4', {}, 'How the Investigator narrowed it down'),
    el('p', {}, `${plural(trials.length, 'fresh run')}, removing earlier tests while the result stayed the same.`), el('div', { class: 'trials' }, rows));
}

const CHECKS = ['The order that failed', 'The order that passed', 'On its own', 'The full test suite', 'A new shuffled order'];

function checkTable(finding, repair) {
  if (!repair.experimentIds?.length) return hasTargetWorkflow(state.run) ? el('p', {}, 'Jest check evidence not recorded for this attempt.') : undefined;
  if (repair.experimentIds.length !== CHECKS.length * 2 && !hasTargetWorkflow(state.run)) return undefined;
  const target = testIndex(finding);
  const cell = id => {
    const experiment = state.byExperiment.get(id);
    if (!experiment) return el('td', {}, 'No evidence');
    return el('td', {}, el('button', { type: 'button', class: 'evidence', onclick: () => showExperiment(experiment) },
      badge(resultOf(experiment, target)), el('small', {}, `${experiment.passed} of ${experiment.passed + experiment.failed} pass`)));
  };
  return el('div', { class: 'scroll' }, el('table', {},
    el('thead', {}, el('tr', {}, ['Judge’s check', 'Before', 'With the patch'].map(name => el('th', { scope: 'col' }, name)))),
    el('tbody', {}, CHECKS.map((name, index) => el('tr', {}, el('th', { scope: 'row' }, name), cell(repair.experimentIds[index * 2]), cell(repair.experimentIds[index * 2 + 1]))))));
}

function targetEvidence(finding, repair) {
  if (!hasTargetWorkflow(state.run)) return undefined;
  const workflow = workflowFor(state.run, finding.id, repair.attempt);
  const gate = workflow.gateEvent;
  const commit = gate?.analyzedCommit;
  return el('section', {}, el('h4', {}, 'Target workflow evidence'),
    el('p', {}, `Target SonarQube: ${workflow.gate}${gate?.timestamp ? ` · ${gate.timestamp}` : ''}`),
    gate?.message && el('p', {}, gate.message),
    el('p', {}, `Analyzed commit: ${typeof commit === 'string' && /^[a-f0-9]{40}$/i.test(commit) ? commit : 'not recorded in the event'}`),
    workflow.pullRequest ? el('a', { href: workflow.pullRequest, target: '_blank', rel: 'noopener noreferrer' }, `Open recorded target PR #${workflow.pullRequest.split('/').at(-1)}`) : el('p', {}, 'Target PR: not recorded for this attempt.'),
    el('p', { class: 'fine' }, 'Target analysis is separate from Flaky Blinders analysis. A recorded decision is not approval or a merge.'));
}

const DIFF_KIND = { '+': 'added', '-': 'removed', '@': 'hunk' };
function diffView(repair) {
  if (!repair.diffText) return repair.diff && el('p', {}, `The patch file ${repair.diff} is not in this folder.`);
  const lines = repair.diffText.trimEnd().split('\n').filter(line => !/^(---|\+\+\+) /.test(line));
  const copy = el('button', { type: 'button', onclick: async () => {
    try {
      await navigator.clipboard.writeText(repair.diffText);
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Copy was blocked. Select the text instead';
    }
  } }, 'Copy patch');
  return el('div', {}, el('pre', { class: 'diff', tabindex: '0', 'aria-label': 'Patch' }, lines.map(line => el('span', { class: DIFF_KIND[line[0]] }, line + '\n'))), copy);
}

function repairs(finding) {
  const started = caseEvents(finding, 'repair').filter(event => event.outcome === 'started');
  const pending = hasTargetWorkflow(state.run) ? started.flatMap(event => {
    const attempt = Number(/\battempt (\d+)\b/i.exec(event.message)?.[1]);
    return attempt && !finding.repairs.some(repair => repair.attempt === attempt)
      ? [{ attempt, status: 'in progress', reason: 'No Judge verdict recorded for this attempt.', experimentIds: [] }] : [];
  }) : [];
  const all = [...finding.repairs, ...pending].sort((a, b) => a.attempt - b.attempt);
  if (!all.length) return undefined;
  return el('section', {}, el('h4', {}, 'Tirion’s repairs, and the Judge’s verdict'),
    all.map((repair, index) => el('details', { class: 'repair', open: index === all.length - 1 },
      el('summary', {}, `Attempt ${repair.attempt} `, el('span', { class: `badge ${repair.status === READY ? 'passed' : repair.status === 'in progress' ? 'missing' : 'failed'}` }, statusWords(repair.status))),
      el('p', {}, repair.reason), checkTable(finding, repair), diffView(repair),
      targetEvidence(finding, repair) ?? el('p', { class: 'fine' }, repair.qualityGate),
      !hasTargetWorkflow(state.run) && safePullRequest(repair.pullRequest)
        ? el('a', { href: repair.pullRequest, target: '_blank', rel: 'noopener noreferrer' }, 'Open draft pull request')
        : undefined)));
}

function notes(finding) {
  const spoken = caseEvents(finding, 'model-tool').filter(event => event.outcome === 'recorded');
  if (!spoken.length) return undefined;
  return el('section', {}, el('h4', {}, 'What the agents wrote'), spoken.map(event => el('blockquote', {}, el('b', {}, event.agent), ' ', event.message)));
}

/** The checkpoint stores errors on one line, so put the stack back on separate lines. */
const readableError = text => text.replaceAll('    at ', '\n    at ').replaceAll('\n\n    at ', '\n    at ');

function drawCase() {
  const finding = state.run.cases.find(item => item.id === state.selectedCase);
  const panel = byId('case');
  if (!finding) {
    panel.replaceChildren(el('p', {}, isLive() ? 'No flaky tests yet. This page updates while the crew works.' : 'No test changed its result during this shift.'));
    return;
  }
  panel.setAttribute('aria-labelledby', `tab-${finding.id}`);
  const source = finding.sourceUrl?.startsWith('https://github.com/') && el('a', { href: finding.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Open the test on GitHub');
  panel.replaceChildren(...[
    el('p', { class: 'fine' }, finding.suite, source && [' · ', source]),
    el('h3', {}, finding.fullName),
    el('p', { class: 'cause' }, finding.cause ? `${finding.cause}.` : finding.reason),
    orderSwitch(finding),
    finding.failure && el('section', {}, el('h4', {}, 'The error when it fails'), el('pre', { class: 'wrap', tabindex: '0' }, readableError(finding.failure))),
    narrowing(finding), repairs(finding), notes(finding),
  ].filter(Boolean));
}

export function drawReport() {
  if (!state.run.cases.some(item => item.id === state.selectedCase)) state.selectedCase = sortedCases()[0]?.id;
  drawTotals();
  drawQueue();
  drawCase();
}

export function showExperiment(experiment) {
  const dialog = byId('experiment');
  const failed = state.run.tests.filter((_, index) => experiment.results[index] === 'F');
  const facts = [
    ['Agent', experiment.agent], ['Order', orderWords(experiment.order)], ['Seed', experiment.seed], ['Tests', experiment.suite ?? 'Full suite'],
    ['Code', experiment.workspace === 'patched' ? 'With the patch' : 'Original'], ['Took', `${(experiment.durationMs / 1000).toFixed(1)}s`],
    ['Ended', experiment.exitReason], ['Evidence file', experiment.evidence],
  ].filter(([, value]) => value !== undefined);
  dialog.replaceChildren(
    el('form', { method: 'dialog' }, el('button', { 'aria-label': 'Close experiment' }, 'Close')),
    el('h3', { id: 'experiment-title' }, `${experiment.passed} passed, ${experiment.failed} failed`),
    el('dl', {}, facts.map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, String(value))))),
    failed.length ? el('div', {}, el('h4', {}, 'Tests that failed'), el('ul', {}, failed.map(test => el('li', {}, test.name)))) : el('p', {}, 'Every recorded test passed.'));
  dialog.showModal();
}

let suspectLimit = 12;

function suspectRows() {
  const hunts = state.run.experiments.filter(item => item.agent === 'Hunter' && item.exitReason === 'completed' && item.results);
  const rows = state.run.tests.map((test, index) => {
    const runs = hunts.filter(item => item.results[index] === 'F' || item.results[index] === 'P');
    const failed = runs.filter(item => item.results[index] === 'F').length;
    return { test, index, runs, failed, total: runs.length, flaky: failed > 0 && failed < runs.length };
  });
  return rows.sort((a, b) => Number(b.flaky) - Number(a.flaky) || b.failed / (b.total || 1) - a.failed / (a.total || 1));
}

function drawStrip(canvas, outcomes) {
  const width = canvas.clientWidth;
  const scale = window.devicePixelRatio || 1;
  canvas.width = width * scale;
  canvas.height = 26 * scale;
  const context = canvas.getContext('2d');
  context.scale(scale, scale);
  const step = width / outcomes.length;
  const colours = { P: '#7fa9a4', F: '#c5331f' };
  // Failures go last so a crowded strip never hides them.
  for (const code of ['P', 'F']) {
    context.fillStyle = colours[code];
    outcomes.forEach((value, index) => {
      if (value === code) context.fillRect(index * step, code === 'F' ? 0 : 9, Math.max(1, step - (step > 4 ? 1.5 : 0)), code === 'F' ? 26 : 17);
    });
  }
}

export function drawSuspects(reset = false) {
  if (reset) suspectLimit = 12;
  const rows = suspectRows();
  const query = byId('suspect-search').value.trim().toLowerCase();
  const suite = byId('suspect-suite').value;
  const flaky = rows.filter(row => row.flaky).length;
  byId('suspect-summary').textContent = `${flaky} of ${plural(rows.length, 'test')} both passed and failed on the same code while the Hunter shuffled the order. Each strip runs from the start of the night to the end, one mark for each run that included the test. Click a mark to see that run.`;
  const matches = rows.filter(row => (!suite || row.test.suite === suite) && row.test.id.toLowerCase().includes(query));
  const shown = matches.slice(0, suspectLimit);
  const canvases = shown.map(row => el('canvas', { role: 'img', 'aria-label': `Failed ${row.failed} of ${row.total} runs` }));
  byId('suspect-list').replaceChildren(...(shown.length ? shown.map((row, index) => {
    const caught = state.run.cases.find(item => item.testId === row.test.id);
    const canvas = canvases[index];
    const runAt = event => row.runs[Math.min(row.total - 1, Math.max(0, Math.floor(event.offsetX / canvas.clientWidth * row.total)))];
    canvas.addEventListener('pointermove', event => {
      const run = runAt(event);
      canvas.title = run ? `${resultOf(run, row.index)[1]} in ${orderWords(run.order)}` : '';
    });
    canvas.addEventListener('click', event => { if (row.total) showExperiment(runAt(event)); });
    const name = caught
      ? el('button', { type: 'button', class: 'link', onclick: () => { selectCase(caught.id); byId('case').scrollIntoView({ block: 'start' }); } }, row.test.name)
      : el('span', {}, row.test.name);
    return el('div', { class: 'suspect' }, el('div', {}, name, el('small', {}, row.test.suite)), canvases[index], el('p', {}, el('b', {}, `${row.failed} of ${row.total}`), ' failed'));
  }) : [el('p', {}, 'No test matches. Clear the search or choose another suite.')]));
  shown.forEach((row, index) => drawStrip(canvases[index], row.runs.map(item => item.results[row.index])));
  byId('more-suspects').hidden = matches.length <= suspectLimit;
}

export function setUpSuspects() {
  byId('suspect-search').addEventListener('input', () => drawSuspects(true));
  byId('suspect-suite').addEventListener('change', () => drawSuspects(true));
  byId('more-suspects').addEventListener('click', () => { suspectLimit += 24; drawSuspects(); });
}
export function fillSuites() {
  const chosen = byId('suspect-suite').value;
  const suites = [...new Set(state.run.tests.map(test => test.suite))].sort((a, b) => a.localeCompare(b));
  byId('suspect-suite').replaceChildren(el('option', { value: '' }, 'All suites'), ...suites.map(suite => el('option', { value: suite }, suite)));
  if (suites.includes(chosen)) byId('suspect-suite').value = chosen;
}
export const eventsSoFar = () => state.run.events.slice(0, countUntil(state.now));
