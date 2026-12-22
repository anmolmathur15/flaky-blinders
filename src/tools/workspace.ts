import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { testEnvironment } from './jest.js';
import { resolve } from 'node:path';

export interface Workspace { path: string; revision: string; lockfileHash: string; jestVersion: string }
/** Snapshot tracked files at HEAD. The source checkout is never modified. */
export async function prepareWorkspace(target: string, destination: string): Promise<Workspace> {
  const source = resolve(target), path = resolve(destination);
  const revision = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
  await mkdir(path);
  const archive = execFileSync('git', ['-C', source, 'archive', '--format=tar', revision], {maxBuffer: 128 * 1024 * 1024});
  execFileSync('tar', ['-xf', '-', '-C', path], {input: archive});
  const lockfileHash = createHash('sha256').update(await readFile(resolve(path, 'package-lock.json'))).digest('hex');
  const env = testEnvironment();
  execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {cwd:path, env, stdio:'pipe', timeout: 300000});
  const jest = JSON.parse(await readFile(resolve(path, 'node_modules/jest/package.json'), 'utf8')) as {version:string};
  if (!jest.version.startsWith('26.')) throw new Error(`Unsupported Jest version ${jest.version}; jasmine2 Jest 26 required`);
  return {path, revision, lockfileHash, jestVersion:jest.version};
}
