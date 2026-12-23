import assert from 'node:assert/strict';
import test from 'node:test';
import { argumentsFor } from '../dist/config.js';
import { checkWithSonar } from '../dist/tools/sonar.js';

const revision = 'a'.repeat(40);
const candidate = 'b'.repeat(40);
const previous = 'c'.repeat(40);
const repository = 'team/target';
const file = '__tests__/sample.test.js';
const branch = 'flaky-blinders/example/case-repair-1';
const prUrl = 'https://github.com/team/target/pull/42';
const token = 'fixture-github-token';

function service({
  gate = 'OK', issues = [], stale = false, existing = false, authFailure = false,
  movingBase = false, reopened = false, extraFile = false, race = false, repoFork = true,
} = {}) {
  const calls = [];
  let head = existing ? candidate : undefined;
  let pr = existing;
  const pull = {
    number: 42, html_url: prUrl, draft: true, state: reopened ? 'closed' : 'open',
    head: { ref: branch, sha: candidate, repo: { full_name: repository } },
    base: { ref: 'main', sha: revision, repo: { full_name: repository } },
  };
  const fetcher = async (input, init) => {
    const url = new URL(input);
    const method = init?.method ?? 'GET';
    const headers = new Headers(init?.headers);
    const body = init?.body && JSON.parse(init.body);
    const path = decodeURIComponent(url.pathname);
    calls.push({ host: url.hostname, path, method, body, search: url.searchParams });
    assert.equal(init?.redirect, 'error');
    if (url.hostname === 'sonarcloud.io') {
      assert.equal(headers.has('authorization'), false);
      if (path === '/api/project_pull_requests/list') return Response.json({
        pullRequests: [{ key: '42', url: prUrl, branch, base: 'main', analysisDate: '2026-12-23T12:00:00Z',
          commit: { sha: stale ? previous : candidate }, status: { qualityGateStatus: gate } }],
      });
      assert.equal(url.searchParams.get('pullRequest'), '42');
      if (path === '/api/qualitygates/project_status') return Response.json({ projectStatus: {
        status: gate, conditions: gate === 'OK' ? [] : [{ status: 'ERROR', metricKey: 'new_coverage', actualValue: '40' }],
      } });
      if (path === '/api/issues/search') return Response.json({ total: issues.length, issues });
    }
    assert.equal(url.hostname, 'api.github.com');
    assert.equal(headers.get('authorization'), 'Bearer ' + token);
    if (authFailure) return new Response(token, { status: 401 });
    const suffix = path.replace('/repos/' + repository, '');
    if (suffix === '') return Response.json({
      full_name: repository, default_branch: 'main', fork: repoFork, private: false,
    });
    if (suffix === '/git/ref/heads/main') return Response.json({ object: { sha: movingBase ? previous : revision } });
    if (suffix === '/git/ref/heads/' + branch) {
      return head ? Response.json({ object: { sha: head } }) : new Response(null, { status: 404 });
    }
    if (suffix === '/git/refs' && method === 'POST') {
      head = revision;
      return Response.json({ object: { sha: head } }, { status: 201 });
    }
    if (suffix === '/contents/' + file && method === 'GET') {
      const ref = url.searchParams.get('ref');
      const after = ref === candidate || (ref === branch && head === candidate);
      return Response.json({ type: 'file', encoding: 'base64', sha: previous,
        content: Buffer.from(after ? 'patched\n' : 'original\n').toString('base64') });
    }
    if (suffix === '/contents/' + file && method === 'PUT') {
      assert.equal(body.branch, branch);
      assert.equal(Buffer.from(body.content, 'base64').toString(), 'patched\n');
      head = candidate;
      return Response.json({ commit: { sha: candidate } });
    }
    if (suffix === '/commits/' + candidate) return Response.json({
      sha: candidate, parents: [{ sha: revision }],
      files: [
        { filename: file, status: 'modified' },
        ...(extraFile ? [{ filename: 'other.js', status: 'modified' }] : []),
      ],
    });
    if (suffix === '/pulls' && method === 'GET') return Response.json(pr ? [pull] : []);
    if (suffix === '/pulls' && method === 'POST') {
      assert.equal(body.draft, true);
      assert.equal(body.base, 'main');
      assert.equal(body.head, branch);
      pr = true;
      return race ? new Response(null, { status: 422 }) : Response.json(pull, { status: 201 });
    }
    if (suffix === '/pulls/42') return Response.json(pull);
    throw new Error('Unexpected mocked endpoint: ' + method + ' ' + path);
  };
  const check = () => checkWithSonar({
    repository, projectKey: 'team_target', token, revision, relativeFile: file,
    content: 'patched\n', branch, title: 'Repair a flaky test', timeoutMs: stale ? 35 : 1000, pollMs: 2, fetcher,
  });
  return { check, calls };
}

test('PR gate configuration is opt-in and saved on new runs only', () => {
  assert.equal(argumentsFor(['run', '--target', '.']).config.sonar, undefined);
  assert.deepEqual(argumentsFor(['run', '--target', '.', '--sonar-repo', repository]).config.sonar, {
    repository, projectKey: 'team_target',
  });
  assert.equal(argumentsFor(['run', '--target', '.', '--sonar-repo', repository, '--sonar-project', 'custom']).config.sonar.projectKey, 'custom');
  assert.throws(() => argumentsFor(['run', '--target', '.', '--sonar-repo', 'https://github.com/team/target']), /OWNER\/NAME/);
  assert.throws(() => argumentsFor(['resume', '--run-id', 'old', '--sonar-repo', repository]), /new run/);
});

test('passing exact-commit scan creates one draft PR and can resume without new writes', async () => {
  const { check, calls } = service();
  const result = await check();
  assert.equal(result.status, 'passed', result.summary);
  assert.equal(result.commit, candidate);
  assert.equal(result.url, prUrl);
  const writes = () => calls.filter(call => call.method !== 'GET').length;
  assert.equal(writes(), 3);
  assert.equal((await check()).status, 'passed');
  assert.equal(writes(), 3);
});

test('an OK gate still rejects open issues and returns a rule and location', async () => {
  const { check } = service({ issues: [{ rule: 'javascript:S111', line: 12, message: 'Example finding' }] });
  const result = await check();
  assert.equal(result.status, 'failed');
  assert.match(result.summary, /javascript:S111.*12.*Example finding/);
});

test('a failed gate returns its failing conditions', async () => {
  const result = await service({ gate: 'ERROR' }).check();
  assert.equal(result.status, 'failed');
  assert.match(result.summary, /new_coverage.*40/);
});

test('analysis of an older commit times out without reading its issues', async () => {
  const { check, calls } = service({ stale: true, existing: true });
  assert.equal((await check()).status, 'unavailable');
  assert.equal(calls.some(call => call.path === '/api/issues/search'), false);
});

test('unauthorized requests never reveal the token or write to GitHub', async () => {
  const { check, calls } = service({ authFailure: true });
  const result = await check();
  assert.equal(result.status, 'unavailable');
  assert.match(result.summary, /401/);
  assert.equal(result.summary.includes(token), false);
  assert.equal(calls.every(call => call.method === 'GET'), true);
});

test('changed base, non-fork target, closed PR and extra commit files stop approval', async t => {
  for (const [label, opts] of Object.entries({
    'changed base': { movingBase: true },
    'non-fork target': { repoFork: false },
    'closed pull request': { existing: true, reopened: true },
    'extra file': { existing: true, extraFile: true },
  })) {
    await t.test(label, async () => {
      const { check, calls } = service(opts);
      assert.equal((await check()).status, 'unavailable');
      assert.equal(calls.every(call => call.method === 'GET'), true);
    });
  }
});

test('concurrent PR creation reconciles to the one already created', async () => {
  const { check, calls } = service({ race: true });
  const result = await check();
  assert.equal(result.status, 'passed', result.summary);
  assert.equal(calls.filter(call => call.path.endsWith('/pulls') && call.method === 'POST').length, 1);
});
