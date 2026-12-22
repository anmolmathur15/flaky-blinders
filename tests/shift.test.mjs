import { strict as assert } from 'node:assert';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import test from 'node:test';
import { dispatch, makeCrew } from '../dist/agents/crew.js';
import { duration } from '../dist/config.js';
import { compareExperiment, outcome } from '../dist/runtime/evidence.js';
import { minimizePrefix } from '../dist/runtime/minimize.js';
import { RunStore } from '../dist/runtime/store.js';
import { validatePatch } from '../dist/tools/integrity.js';
import { readEvents, replay } from '../dist/report/replay.js';
import { renderReport } from '../dist/report/markdown.js';

const event = runId => ({
  seq: 1, runId, timestamp: '2026-12-22T01:00:00.000Z',
  agent: 'Hunter', step: 'experiment', outcome: 'passed', message: 'baseline',
});

test('enforces shift duration syntax and bounds', () => {
  assert.equal(duration('6h30m'), 23_400_000);
  for (const invalid of ['', '6.5h', '0s', '30h', '12']) assert.throws(() => duration(invalid));
});

test('minimization retains a real dependency and obeys budget', async () => {
  let trials = 0;
  const evaluate = async order => { trials++; return order.includes('trigger'); };
  assert.deepEqual(await minimizePrefix(['noise', 'trigger', 'target'], 'target', 5, evaluate), ['trigger', 'target']);
  assert.ok(trials <= 5);
  assert.deepEqual(await minimizePrefix(['noise', 'target'], 'target', 0, evaluate), ['noise', 'target']);
  await assert.rejects(() => minimizePrefix(['target', 'target'], 'target', 4, evaluate), /Invalid/);
});

test('assertion outcomes exclude errors and patch verification rejects removed tests and regressions', () => {
  const tests = [{ id: 'target', status: 'failed' }, { id: 'control', status: 'passed' }];
  const baseline = { exitReason: 'completed', actualOrder: ['target', 'control'], tests };
  const clean = { ...baseline, tests: [{ id: 'target', status: 'passed' }, tests[1]] };
  assert.equal(outcome({ ...baseline, exitReason: 'timeout' }, 'target'), undefined);
  assert.equal(outcome({ ...baseline, actualOrder: ['control'] }, 'target'), undefined);
  assert.deepEqual(compareExperiment(baseline, clean, 'target'), []);
  assert.ok(compareExperiment(baseline, { ...clean, actualOrder: ['target'], tests: clean.tests.slice(0, 1) }, 'target').length);
  assert.ok(compareExperiment(baseline, { ...clean, tests: [clean.tests[0], { id: 'control', status: 'failed' }] }, 'target').length);
});

test('checkpoint serializes ownership and repairs a partial event projection', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'flaky-store-'));
  const store = new RunStore(dir);
  const release = store.lock();
  try {
    assert.throws(() => new RunStore(dir).lock(), /Another process/);
    const state = { runId: basename(dir), events: [event(basename(dir))] };
    store.save(state);
    writeFileSync(join(dir, 'events.jsonl'), '{"truncated":');
    assert.deepEqual(await readEvents(join(dir, 'events.jsonl')), []);
    store.save(store.read());
    assert.deepEqual(await readEvents(join(dir, 'events.jsonl')), state.events);
    assert.deepEqual(store.read(), state);
    const lines = [];
    await replay(state.events, 0, line => lines.push(line));
    assert.match(lines[0], /PLAYBACK/);
    assert.match(lines[1], /Hunter experiment/);
  } finally {
    release();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Omega completes and persists a real workflow tool step', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'flaky-omega-'));
  try {
    const result = await dispatch('Hunter', dir, async () => ({ value: 173 }));
    assert.deepEqual(result, { value: 173 });
    assert.ok(statSync(join(dir, 'omega.json')).size > 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Omega Chat Completions sends the scoped tool with no reasoning fields', async () => {
  const previous = process.env.UPB_API_KEY;
  process.env.UPB_API_KEY = 'test-only-fake-key';
  let requests = 0;
  try {
    const ask = makeCrew(() => requests++, async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.reasoning_effort, undefined);
      assert.equal(body.reasoning, undefined);
      assert.deepEqual(body.tools.map(item => item.function.name), ['submit_probe']);
      const call = { id: 'fixture-call', type: 'function', function: {
        name: 'submit_probe', arguments: JSON.stringify({ assessment: 'probe ok', evidence: ['fixture'] }),
      } };
      if (body.stream) {
        const chunk = { choices: [{ index: 0, finish_reason: 'tool_calls', delta: {
          role: 'assistant', tool_calls: [{ index: 0, ...call }],
        } }] };
        return new Response('data: ' + JSON.stringify(chunk) + '\n\ndata: [DONE]\n\n', {
          headers: { 'content-type': 'text/event-stream' },
        });
      }
      return Response.json({
        choices: [{ index: 0, finish_reason: 'tool_calls', message: { role: 'assistant', content: null, tool_calls: [call] } }],
      });
    });
    const answer = await ask('Probe', { evidence: ['fixture'] }, ['fixture'], 5000);
    assert.equal(answer.assessment, 'probe ok');
    assert.equal(requests, 1);
  } finally {
    if (previous === undefined) delete process.env.UPB_API_KEY;
    else process.env.UPB_API_KEY = previous;
  }
});

test('repair integrity rejects common suppression and permits a targeted listener correction', () => {
  const relativeFile = '__tests__/listener.test.js';
  const before = "test('listener', () => expect(started).toHaveBeenCalled());";
  const validate = after => validatePatch({ relativeFile, before, after, allowedFiles: [relativeFile] });
  assert.equal(validate(before.replace('started', 'changed')).ok, true);
  assert.equal(validate(before.replace('test(', 'test.skip(')).ok, false);
  assert.equal(validate("test('listener', () => {});").ok, false);
});

test('report counts real executions and preserves review decisions', () => {
  const text = renderReport({
    runId: 'fixture', status: 'completed', startedAt: '2026-12-22T00:00:00Z', deadline: '2026-12-22T06:00:00Z',
    target: { revision: 'example', jestVersion: '26.6.3', lockfileHash: 'example' },
    experiments: [], cases: [], events: [], modelRequests: 0,
  });
  assert.match(text, /Distinct tests: 0/);
  assert.match(text, /token usage: unknown/);
});
