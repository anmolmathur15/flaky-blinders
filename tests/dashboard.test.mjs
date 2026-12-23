import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { listRuns, loadRun } from '../dist/dashboard/model.js';
import { dashboardServer, exportDashboard, renderHome } from '../dist/dashboard/server.js';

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
  assert.doesNotMatch(page, /^import |src="\/|href="\/|url\(fonts|\/api\/runs/m);
}));
