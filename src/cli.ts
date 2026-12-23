import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { argumentsFor } from './config.js';
import { makeCrew } from './agents/crew.js';
import { readEvents, replay } from './report/replay.js';
import { prepareWorkspace } from './tools/workspace.js';
import { executeShift, startState, writeReport, type ShiftState } from './runtime/shift.js';
import { RunStore } from './runtime/store.js';
import { dashboardServer, exportDashboard } from './dashboard/server.js';

const root = new URL('../', import.meta.url);
const help = `Flaky Blinders

npm run shift -- plan --target ../target
npm run shift -- probe
npm run shift -- run --target ../target --duration 6h30m
npm run shift -- resume --run-id RUN_ID
npm run shift -- report --run-id RUN_ID
npm run shift -- replay --run-id RUN_ID --seconds 25
npm run shift -- dashboard
npm run shift -- dashboard --run-id RUN_ID --export dashboard.html

The target must be an authorized Git checkout with pinned Jest 26 jasmine2 dependencies.
Run options: --max-attempts, --max-cases, --max-model-requests, --interval, --timeout, --source-url.
Candidate quality gate: --sonar-repo OWNER/NAME, optional --sonar-project KEY (requires TARGET_GITHUB_TOKEN).
Dashboard options: --port, --runs-dir, --export.
`;

function prepareTirion(dir: string): void {
  if (process.env.TIRION_HOME) return;
  const settings = join(dir, 'private', 'tirion', 'config');
  mkdirSync(settings, { recursive: true, mode: 0o700 });
  writeFileSync(join(settings, 'user-settings.toml'), readFileSync(new URL('tirion-settings.toml', root)), { mode: 0o600 });
  process.env.TIRION_HOME = dirname(settings);
}

function openDashboard(options: ReturnType<typeof argumentsFor>): void {
  const runs = resolve(options.runsDir);
  if (options.exportPath) {
    if (!options.runId) throw new Error('Export requires --run-id');
    exportDashboard(runs, options.runId, resolve(options.exportPath));
    console.log('Saved ' + options.exportPath);
    return;
  }
  const server = dashboardServer(runs);
  server.on('error', error => {
    console.error('The dashboard could not start: ' + error.message + '. Try another --port.');
    process.exitCode = 1;
  });
  server.listen(options.port, '127.0.0.1', () => {
    console.log('Dashboard ready at http://127.0.0.1:' + options.port + ' (press Ctrl+C to close)');
  });
}

async function main() {
  const options = argumentsFor(process.argv.slice(2));
  if (options.help || !options.command) {
    console.log(help);
    return;
  }
  if (options.command === 'probe') {
    const ask = makeCrew(() => undefined);
    const result = await ask('Probe', { instruction: 'Submit the exact assessment: flaky-blinders-tool-ok', evidence: ['probe'] }, ['probe'], 30_000);
    if (result.assessment !== 'flaky-blinders-tool-ok') throw new Error('Unexpected tool probe result');
    console.log('Omega tool call succeeded. Chat Completions request contained no reasoning parameter.');
    return;
  }
  if (options.command === 'dashboard') {
    openDashboard(options);
    return;
  }
  if (options.command === 'plan') {
    if (!options.config) throw new Error('Plan requires --target');
    const temporary = await mkdtemp(join(tmpdir(), 'flaky-plan-'));
    try {
      const target = await prepareWorkspace(options.config.target, join(temporary, 'target'));
      const args = [join(target.path, 'node_modules/jest/bin/jest.js'), '--listTests', '--runInBand', '--json'];
      const { execFileSync } = await import('node:child_process');
      const env = { PATH: process.env.PATH, LANG: process.env.LANG };
      const rootPath = await realpath(target.path);
      const list = JSON.parse(execFileSync(process.execPath, args, { cwd: target.path, env, encoding: 'utf8', timeout: options.config.timeoutMs })) as string[];
      console.log(JSON.stringify({
        revision: target.revision, jestVersion: target.jestVersion, lockfileHash: target.lockfileHash,
        suites: list.map(path => relative(rootPath, path)), orders: ['original', 'reverse', 'seeded'],
        budget: { durationMs: options.config.durationMs, maxAttempts: options.config.maxAttempts, maxCases: options.config.maxCases },
        output: 'runs/<run-id>', allowedEdits: 'One relevant test file per attempt',
      }, null, 2));
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }
    return;
  }

  const runId = options.runId ?? (options.command === 'run' ? new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID().slice(0, 8) : '');
  if (!runId) throw new Error('Specify --run-id');
  const store = new RunStore<ShiftState>(resolve('runs', runId));
  if (options.command === 'report') {
    const state = store.read();
    writeReport(store, state);
    process.stdout.write(await readFile(join(store.dir, 'report.md'), 'utf8'));
    return;
  }
  if (options.command === 'replay') {
    await replay(await readEvents(join(store.dir, 'events.jsonl')), options.seconds);
    return;
  }
  if (options.command !== 'run' && options.command !== 'resume') throw new Error('Unknown command ' + options.command);
  if (!process.env.UPB_API_KEY) throw new Error('Export UPB_API_KEY before starting a shift');
  if (options.command === 'run' && !options.config) throw new Error('Run requires --target');
  if (options.config?.sonar && !process.env.TARGET_GITHUB_TOKEN) {
    throw new Error('Export TARGET_GITHUB_TOKEN to use --sonar-repo');
  }

  const resumed = options.command === 'resume';
  const unlock = store.lock();
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  try {
    prepareTirion(store.dir);
    let state: ShiftState;
    if (resumed) {
      state = store.read();
      if (state.config.sonar && !process.env.TARGET_GITHUB_TOKEN) {
        throw new Error('Export TARGET_GITHUB_TOKEN to resume the SonarQube gate');
      }
      if (state.schema !== 1 || state.nodeVersion !== process.version) throw new Error('Resume requires the original checkpoint schema and Node version');
      const paths = await readdir(state.target.path);
      if (!paths.includes('package-lock.json') || !paths.includes('node_modules')) throw new Error('Recorded target snapshot is missing');
      const { createHash } = await import('node:crypto');
      const lockfileHash = createHash('sha256').update(await readFile(join(state.target.path, 'package-lock.json'))).digest('hex');
      if (lockfileHash !== state.target.lockfileHash) throw new Error('Recorded target lockfile changed');
    } else {
      if (existsSync(join(store.dir, 'checkpoint.json'))) throw new Error('Run ID already exists. Use resume or choose another ID.');
      const snapshot = join(store.dir, 'private', 'target');
      mkdirSync(dirname(snapshot), { recursive: true, mode: 0o700 });
      rmSync(snapshot, { recursive: true, force: true });
      const target = await prepareWorkspace(options.config!.target, snapshot);
      state = startState(runId, options.config!, target);
    }
    console.log('SHIFT ' + runId + ' · deadline ' + state.deadline);
    await executeShift(store, state, controller.signal, resumed);
    if (controller.signal.aborted) process.exitCode = 130;
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    unlock();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
