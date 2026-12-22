import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';
import { testEnvironment } from './jest.js';

export interface Workspace {
  path: string;
  revision: string;
  lockfileHash: string;
  jestVersion: string;
}

function npmCli(): string {
  const candidates = [
    process.env.npm_execpath,
    resolve(dirname(process.execPath), 'npm'),
    '/usr/bin/npm',
    '/usr/local/bin/npm',
    '/opt/homebrew/bin/npm',
    '/opt/homebrew/opt/node@20/bin/npm',
  ];
  for (const candidate of candidates) {
    if (!candidate || !isAbsolute(candidate) || !existsSync(candidate)) continue;
    const script = realpathSync(candidate);
    if (script.split('/').slice(-3).join('/') === 'npm/bin/npm-cli.js') return script;
  }
  throw new Error('npm CLI not found. Run the application through npm run shift.');
}

/** Snapshot tracked files at HEAD. The source checkout is never modified. */
export async function prepareWorkspace(target: string, destination: string): Promise<Workspace> {
  const source = resolve(target);
  const path = resolve(destination);
  const revision = execFileSync('/usr/bin/git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  await mkdir(path);
  const archive = execFileSync('/usr/bin/git', ['-C', source, 'archive', '--format=tar', revision], { maxBuffer: 128 * 1024 * 1024 });
  execFileSync('/usr/bin/tar', ['-xf', '-', '-C', path], { input: archive });
  const lockfileHash = createHash('sha256').update(await readFile(resolve(path, 'package-lock.json'))).digest('hex');
  execFileSync(process.execPath, [npmCli(), 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
    cwd: path,
    env: testEnvironment(),
    stdio: 'pipe',
    timeout: 300_000,
  });
  const jest = JSON.parse(await readFile(resolve(path, 'node_modules/jest/package.json'), 'utf8')) as { version: string };
  if (!jest.version.startsWith('26.')) throw new Error('Unsupported Jest version ' + jest.version + '; jasmine2 Jest 26 required');
  return { path, revision, lockfileHash, jestVersion: jest.version };
}
