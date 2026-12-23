import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { listRuns, loadRun } from '../dist/dashboard/model.js';
import { dashboardServer, exportDashboard, renderHome } from '../dist/dashboard/server.js';
import { attemptEvents, hasTargetWorkflow, workflowFor } from '../src/dashboard/web/core.js';

const suite = '__tests__/a.test.js';
const [first, target] = [`${suite}::first`, `${suite}::target </script>`];

/** A small synthetic shift: one flaky test, one rejected patch and one accepted patch. */
function writeRun(runs, runId) {
  const dir = join(runs, runId);
  mkdirSync(join(dir, 'evidence'), { recursive: true });
  const start = Date.parse('2026-01-01T00:00:00Z');
  const events = [];
  const experiments = [];
  const emit = (agent, step, outcome, message, caseId, artifact) => events.push({
    seq: events.length + 1, timestamp: new Date(start + events.length * 1000).toISOString(), runId, agent, step, outcome, message, caseId, artifact,
  });
  const result = (id, status, failure) => ({ id, suite, fullName: id.split('::')[1], status, failure });
  const experiment = (number, agent, order, failed, caseId, workspace = 'target') => {
    const id = String(number).padStart(20, '0');
    const evidence = `evidence/${id}.json`;
    const run = {
      exitReason: 'completed', durationMs: 5, actualOrder: [first, target],
      tests: [result(first, 'passed'), result(target, failed ? 'failed' : 'passed', failed ? 'expected 1' : undefined)],
    };
    emit(agent, 'experiment', 'started', `${id} ${order} ${suite}`, caseId);
    writeFileSync(join(dir, evidence), JSON.stringify(run));
    experiments.push({ id, agent, order, suite, evidence, caseId, workspace, ...run });
    emit(agent, 'experiment', 'completed', `${id} · ${failed ? 1 : 2} passed, ${failed ? 1 : 0} failed`, caseId, evidence);
    return id;
  };
  emit('Hunter', 'shift', 'started', 'Pinned abc123 · Node v22.18.0 · Jest 26.6.3');
  const baseline = experiment(1, 'Hunter', 'original', false);
  experiment(2, 'Hunter', 'reverse', true);
  emit('Hunter', 'discovery', 'mixed', target, 'case1', experiments[1].evidence);
  const aloneId = experiment(3, 'Investigator', 'custom', false, 'case1');
  const passId = experiment(4, 'Investigator', 'custom', false, 'case1');
  const failId = experiment(5, 'Investigator', 'custom', true, 'case1');
  const cause = 'A preceding test induces the observed failing outcome';
  emit('Investigator', 'isolation', 'confirmed', cause, 'case1');
  const repairs = [1, 2].map(attempt => {
    emit('Fixer', 'repair', 'started', `Tirion attempt ${attempt}`, 'case1');
    const unseen = experiment(attempt * 10, 'Judge', 'seeded', true, 'case1');
    const before = [failId, passId, aloneId, baseline, unseen];
    const experimentIds = before.flatMap((id, index) => [id, experiment(attempt * 10 + index + 1, 'Judge', 'custom', attempt === 1, 'case1', 'patched')]);
    const status = attempt === 1 ? 'rejected' : 'ready for human review';
    const diff = `evidence/case1-repair-${attempt}.diff`;
    writeFileSync(join(dir, diff), '@@ -1 +1 @@\n-old\n+new\n');
    const qualityGate = attempt === 1 ? 'Target SonarQube unavailable' : 'SonarQube gate OK, 0 unresolved PR issues';
    const pullRequest = attempt === 2 ? 'https://github.com/team/target/pull/42' : undefined;
    emit('Judge', 'verdict', status, `Reason ${attempt}`, 'case1', diff);
    Object.assign(events.at(-1), { qualityGate, pullRequest });
    return { attempt, status, reason: `Reason ${attempt}`, diff, qualityGate, pullRequest, experimentIds };
  });
  emit('Reporter', 'case-report', 'updated', 'ready for human review · target', 'case1', 'report.md');
  emit('Reporter', 'shift', 'completed', '17 experiments, 1 inconsistent tests', undefined, 'report.md');
  writeFileSync(join(dir, 'events.jsonl'), events.map(event => JSON.stringify(event) + '\n').join(''));
  writeFileSync(join(dir, 'checkpoint.json'), JSON.stringify({
    runId, status: 'completed', startedAt: events[0].timestamp, finishedAt: events.at(-1).timestamp, deadline: events.at(-1).timestamp,
    target: { path: '/private/machine/path', revision: 'abc123', jestVersion: '26.6.3' }, config: { target: '/private/machine/path' },
    modelRequests: 3, tirionAttempts: 2, experiments, events, cases: [{
      id: 'case1', testId: target, suite, fullName: target.split('::')[1], status: 'ready for human review', reason: 'Reason 2', cause, passId, failId, aloneId, repairs,
    }],
  }));
  return dir;
}

async function withRuns(check) {
  const runs = mkdtempSync(join(tmpdir(), 'flaky-dashboard-'));
  try {
    await check(runs, writeRun(runs, 'shift-1'));
  } finally {
    rmSync(runs, { recursive: true, force: true });
  }
}

test('dashboard rebuilds the same cases and experiments from the published log alone', () => withRuns((runs, dir) => {
  const saved = loadRun(runs, 'shift-1');
  assert.equal(JSON.stringify(saved).includes('/private/machine/path'), false);
  rmSync(join(dir, 'checkpoint.json'));
  const rebuilt = loadRun(runs, 'shift-1');
  assert.equal(rebuilt.source, 'evidence');
  assert.equal(rebuilt.status, 'completed');
  assert.equal(rebuilt.revision, 'abc123');
  assert.deepEqual(JSON.parse(JSON.stringify(rebuilt.cases)), JSON.parse(JSON.stringify(saved.cases)));
  assert.deepEqual(rebuilt.experiments, saved.experiments);
  assert.equal(rebuilt.cases[0].repairs[1].pullRequest, 'https://github.com/team/target/pull/42');
  assert.match(rebuilt.cases[0].repairs[1].qualityGate, /gate OK/);
  assert.equal(rebuilt.modelRequests, undefined);
  writeFileSync(join(dir, 'report.md'), '- Omega model requests: 25 · token usage: 10 input, 4 output.');
  const reported = loadRun(runs, 'shift-1');
  assert.deepEqual([reported.modelRequests, reported.usage], [25, { inputTokens: 10, outputTokens: 4 }]);
}));

test('dashboard tolerates a cut-off log and missing evidence', () => withRuns((runs, dir) => {
  rmSync(join(dir, 'checkpoint.json'));
  rmSync(join(dir, 'evidence'), { recursive: true });
  const log = readFileSync(join(dir, 'events.jsonl'), 'utf8');
  writeFileSync(join(dir, 'events.jsonl'), log.slice(0, -20));
  const run = loadRun(runs, 'shift-1');
  assert.equal(run.status, 'log ends early');
  assert.deepEqual([run.experiments[1].passed, run.experiments[1].failed], [1, 1]);
  writeFileSync(join(dir, 'events.jsonl'), 'broken\n' + log);
  assert.throws(() => loadRun(runs, 'shift-1'));
}));

test('dashboard lists the most recent run first, whatever its name', () => withRuns(runs => {
  mkdirSync(join(runs, 'a-later-shift'));
  writeFileSync(join(runs, 'a-later-shift', 'events.jsonl'), '{"timestamp":"2026-01-02T00:00:00Z"}\n');
  assert.deepEqual(listRuns(runs), ['a-later-shift', 'shift-1']);
}));

test('dashboard server is read-only and serves only known runs', () => withRuns(async runs => {
  mkdirSync(join(runs, 'empty'));
  assert.deepEqual(listRuns(runs), ['shift-1']);
  assert.deepEqual(listRuns(join(runs, 'missing')), []);
  const server = dashboardServer(runs);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    assert.match(await (await fetch(base + '/')).text(), /Flaky Blinders/);
    const run = await fetch(base + '/api/runs/shift-1');
    assert.equal((await run.json()).cases.length, 1);
    assert.equal((await fetch(base + '/api/runs/shift-1', { headers: { 'if-none-match': run.headers.get('etag') } })).status, 304);
    for (const path of ['/api/runs/empty', '/api/runs/..%2f..', '/package.json', '/api/runs/']) assert.equal((await fetch(base + path)).status, 404);
    assert.equal((await fetch(base + '/', { method: 'POST' })).status, 405);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}));

test('exported dashboard is self-contained and escapes run text', () => withRuns(runs => {
  const output = join(runs, 'page.html');
  exportDashboard(runs, 'shift-1', output);
  const page = readFileSync(output, 'utf8');
  assert.equal(page.includes('target </script>'), false);
  assert.doesNotMatch(page, /^import |src="\/|href="\/|url\(fonts/m);
}));

test('homepage embeds the shared film and links to both static dashboards', () => withRuns(runs => {
  const run = loadRun(runs, 'shift-1', { evidenceOnly: true });
  const page = renderHome(run);
  const data = page.match(/<script type="application\/json" id="run-data">([^<]+)<\/script>/)?.[1];
  assert.deepEqual(JSON.parse(data), JSON.parse(JSON.stringify(run)));
  assert.match(page, /<h1 id="film-title">The night in 30 seconds<\/h1>/);
  assert.match(page, /id="film-story"/);
  assert.match(page, /rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml;base64,/);
  assert.match(page, /href="overnight.html">Open full dashboard/);
  assert.match(page, /href="recovery.html">Crash-recovery rehearsal/);
  assert.match(page, /href="best.html">BEST · 10-minute rehearsal/);
  assert.doesNotMatch(page, /^import |src="\/|href="\/|url\(fonts|\/api\/runs/m);
}));

test('static homepage features BEST while the overnight dashboard keeps its own run', () => {
  execFileSync(process.execPath, ['dist/dashboard/build-site.js']);
  const embedded = file => {
    const page = readFileSync(join('dist/dashboard-site', file), 'utf8');
    const data = page.match(/<script type="application\/json" id="run-data">([^<]+)<\/script>/)?.[1];
    return JSON.parse(data);
  };
  const serializedRun = id => JSON.parse(JSON.stringify(loadRun('runs', id, { evidenceOnly: true })));
  assert.deepEqual(embedded('index.html'), serializedRun('best-live-20261223-162100'));
  assert.deepEqual(embedded('overnight.html'), serializedRun('nightshift-2026-12-22'));
});

test('external workflow follows recorded gate events, including incomplete and failing checks', () => {
  const repair = { agent: 'Fixer', step: 'repair', outcome: 'started', caseId: 'a' };
  const pending = { agent: 'Judge', step: 'quality-gate', outcome: 'started', caseId: 'a' };
  const pass = { agent: 'Judge', step: 'quality-gate', outcome: 'passed', caseId: 'a', pullRequest: 'https://github.com/team/target/pull/42' };
  const failed = { agent: 'Judge', step: 'quality-gate', outcome: 'failed', caseId: 'b', pullRequest: 'https://github.com/team/target/pull/43' };
  assert.equal(workflowFor({}).gate, 'not recorded');
  assert.equal(workflowFor({ events: [repair] }).tirion, true);
  assert.equal(workflowFor({ events: [repair] }).gate, 'not recorded');
  assert.equal(workflowFor({ events: [repair, pending] }).gate, 'pending');
  assert.equal(workflowFor({ events: [repair, pending, pass, failed] }, 'a').gate, 'passed');
  assert.equal(workflowFor({ events: [repair, pending, pass, failed] }).gate, 'failed');
  assert.equal(workflowFor({ events: [pass, { ...pending, outcome: 'unavailable' }] }).gate, 'unavailable');
  assert.equal(workflowFor({ events: [{ ...pass, outcome: 'unexpected', pullRequest: 'https://github.com.evil.test/team/target/pull/42' }] }).gate, 'other');
  assert.equal(workflowFor({ events: [{ ...pass, pullRequest: 'https://github.com.evil.test/team/target/pull/42' }] }).pullRequest, undefined);
  assert.equal(workflowFor({ events: [pass, pending] }).pullRequest, pass.pullRequest);
});

test('workflow keeps attempts separate and recognizes incomplete configured runs', () => {
  const start = number => ({ agent: 'Fixer', step: 'repair', outcome: 'started', message: `Tirion attempt ${number}`, caseId: 'a' });
  const gate = (outcome, pullRequest) => ({ agent: 'Judge', step: 'quality-gate', outcome, pullRequest, caseId: 'a' });
  const run = { events: [start(1), gate('failed', 'https://github.com/team/target/pull/1'), start(2), gate('started'), start(3)] };
  assert.equal(hasTargetWorkflow(run), true);
  assert.equal(hasTargetWorkflow({ targetGateConfigured: true, events: [] }), true);
  assert.equal(hasTargetWorkflow({ targetGateConfigured: false, events: [] }), false);
  assert.deepEqual([1, 2, 3].map(n => workflowFor(run, 'a', n).gate), ['failed', 'pending', 'not recorded']);
  assert.equal(workflowFor(run, 'a', 2).pullRequest, undefined);
  assert.equal(workflowFor(run, 'a', 3).pullRequest, undefined);
  assert.equal(attemptEvents(run, 'a', 4).length, 0);
});

test('checkpoint exposes only whether target gate is configured', () => withRuns((runs, dir) => {
  const file = join(dir, 'checkpoint.json');
  const checkpoint = JSON.parse(readFileSync(file, 'utf8'));
  checkpoint.config.sonar = { repository: 'private/target', projectKey: 'secret-config-value' };
  writeFileSync(file, JSON.stringify(checkpoint));
  const run = loadRun(runs, 'shift-1');
  assert.equal(run.targetGateConfigured, true);
  assert.doesNotMatch(JSON.stringify(run), /secret-config-value|private\/target/);
  assert.equal(loadRun(runs, 'shift-1', { evidenceOnly: true }).targetGateConfigured, undefined);
}));

test('published BEST run reconciles the recorded gate and five checks', () => {
  const run = loadRun('runs', 'best-live-20261223-162100', { evidenceOnly: true });
  const ready = run.cases.filter(item => item.status === 'ready for human review');
  assert.equal(run.experiments.length, 53);
  assert.equal(run.cases.length, 58);
  assert.equal(ready.length, 1);
  const repair = ready[0].repairs[0];
  assert.equal(repair.experimentIds.length, 10);
  assert.ok(repair.experimentIds.filter((_, index) => index % 2).every(id => {
    const item = run.experiments.find(experiment => experiment.id === id);
    return item?.exitReason === 'completed' && item.failed === 0 && item.passed > 0;
  }));
  const gate = workflowFor(run, ready[0].id, repair.attempt);
  assert.equal(gate.gate, 'passed');
  assert.equal(gate.pullRequest, 'https://github.com/anmolmathur15/jest-webextension-mock/pull/2');
  assert.equal(gate.gateEvent.timestamp, '2026-12-23T16:22:16.255Z');
});
