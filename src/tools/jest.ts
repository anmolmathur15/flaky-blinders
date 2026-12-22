import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Order = 'original' | 'reverse' | 'seeded' | 'custom';
const setupByWorkspace = new Map<string, string[]>();

export function testEnvironment(): NodeJS.ProcessEnv {
  const keys = ['PATH', 'Path', 'HOME', 'USERPROFILE', 'SystemRoot', 'TEMP', 'TMP', 'TMPDIR', 'LANG', 'LC_ALL', 'npm_config_cache'];
  return Object.fromEntries(keys.map(key => [key, process.env[key]]));
}

function jestSetup(root: string, executable: string, timeout: number): string[] {
  const previous = setupByWorkspace.get(root);
  if (previous) return previous;
  const settings = execFileSync(process.execPath, [executable, '--showConfig', '--runInBand'], {
    cwd: root, env: testEnvironment(), encoding: 'utf8', timeout,
  });
  const { configs } = JSON.parse(settings) as { configs: { testRunner: string; setupFilesAfterEnv: string[] }[] };
  if (configs.length !== 1 || !configs[0].testRunner.includes('jest-jasmine2')) {
    throw new Error('A single Jest 26 project using jest-jasmine2 is required');
  }
  const setup = configs[0].setupFilesAfterEnv;
  setupByWorkspace.set(root, setup);
  return setup;
}

export interface JestOptions { workspace: string; suite?: string; order: Order; seed?: number; testIds?: string[]; timeoutMs: number; artifactPath: string; signal?: AbortSignal }
export interface TestResult { id: string; suite: string; fullName: string; status: string; failure: string }
export interface JestResult { exitReason: 'completed' | 'timeout' | 'error'; durationMs: number; tests: TestResult[]; actualOrder: string[]; artifactPath: string; exitCode: number | null }
const clean = (s: string, root: string): string => {
  let out = s.split(root).join('<target>').replace(/\x1b\[[0-9;]*m/g, '');
  for (const [key, value] of Object.entries(process.env)) if ((/KEY|TOKEN|SECRET|PASSWORD/i).test(key) && value && value.length >= 8) out = out.split(value).join('[REDACTED]');
  return out;
};
export async function runJest(options: JestOptions): Promise<JestResult> {
  const root = resolve(options.workspace);
  if (options.order === 'custom' && (!options.suite || !options.testIds?.length)) throw new Error('Custom order requires a suite and test IDs');
  if (options.suite && (resolve(root, options.suite) !== root && !resolve(root, options.suite).startsWith(root + sep))) throw new Error('Suite must be within workspace');
  const names = (options.testIds ?? []).map(id => { const prefix = `${options.suite}::`; if (!id.startsWith(prefix)) throw new Error('Custom test ID must match suite'); return id.slice(prefix.length); });
  if (new Set(names).size !== names.length) throw new Error('Duplicate custom test ID');
  const executable = resolve(root, 'node_modules/jest/bin/jest.js');
  const setup = jestSetup(root, executable, options.timeoutMs);
  const temp = await mkdtemp(resolve(tmpdir(), 'flaky-jest-'));
  const output = resolve(temp, 'result.json'), orderFile = resolve(temp, 'order.jsonl');
  await writeFile(orderFile, '');
  const hook = fileURLToPath(new URL('../../src/tools/jasmine-order.cjs', import.meta.url));
  const args = [executable, '--runInBand', '--coverage=false', '--bail=0', '--no-cache', '--json', `--outputFile=${output}`, '--setupFilesAfterEnv', ...setup, hook];
  if (options.suite) args.push('--runTestsByPath', resolve(root, options.suite));
  if (names.length) args.push(`--testNamePattern=${names.map(n => `^(?:${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})$`).join('|')}`);
  const env: NodeJS.ProcessEnv = {...testEnvironment(), FB_WORKSPACE:root, FB_ORDER:options.order, FB_SEED:String(options.seed ?? 1), FB_TEST_NAMES:JSON.stringify(names), FB_ORDER_FILE:orderFile};
  const start = Date.now(); let stdout = '', stderr = '', timedOut = false;
  const child = spawn(process.execPath, args, {cwd:root, env, detached:process.platform !== 'win32'});
  child.stdout.on('data', data => { stdout += String(data); }); child.stderr.on('data', data => { stderr += String(data); });
  const kill = () => {
    if (child.pid === undefined) return;
    try { process.kill(process.platform === 'win32' ? child.pid : -child.pid, 'SIGKILL'); }
    catch { child.kill('SIGKILL'); }
  };
  const timer = setTimeout(() => { timedOut = true; kill(); }, options.timeoutMs);
  options.signal?.addEventListener('abort', kill, { once: true });
  if (options.signal?.aborted) kill();
  const exitCode = await new Promise<number | null>(resolveExit => { child.on('error', () => resolveExit(null)); child.on('close', resolveExit); }); clearTimeout(timer); options.signal?.removeEventListener('abort', kill);
  let raw: any; try { raw = JSON.parse(await readFile(output, 'utf8')); } catch { raw = undefined; }
  const tests: TestResult[] = (raw?.testResults ?? []).flatMap((suite: any) => (suite.assertionResults ?? []).map((test: any) => { const path = relative(root, suite.name).split(sep).join('/'); return {id:`${path}::${test.fullName}`, suite:path, fullName:test.fullName, status:test.status, failure:clean((test.failureMessages ?? []).join('\n'), root)}; }));
  const passedOrFailed = new Set(tests.filter(test => ['passed', 'failed'].includes(test.status)).map(test => test.id));
  const orderIds = (await readFile(orderFile, 'utf8')).split('\n').filter(Boolean).map(line => JSON.parse(line) as string);
  const actualOrder = orderIds.filter(id => passedOrFailed.has(id));
  const runtimeError = !raw || Number(raw.numRuntimeErrorTestSuites) > 0;
  const result: JestResult = {exitReason:timedOut ? 'timeout' : runtimeError ? 'error' : 'completed', durationMs:Date.now()-start, tests, actualOrder, artifactPath:options.artifactPath, exitCode};
  await writeFile(options.artifactPath, JSON.stringify({
    ...result, artifactPath: relative(root, options.artifactPath).split(sep).at(-1),
    stdout: clean(stdout, root), stderr: clean(stderr, root),
  }, null, 2), { mode: 0o600 });
  await rm(temp, {recursive:true, force:true}); return result;
}
