import { createHash } from 'node:crypto';
import path from 'node:path';

export interface PatchInput { relativeFile: string; before: string; after: string; allowedFiles: string[] }
export interface PatchValidation { ok: boolean; reasons: string[]; fingerprint: string; requiresReview: true }

/** A conservative screening gate, not a proof of semantic equivalence. */
export function validatePatch(input: PatchInput): PatchValidation {
  const { relativeFile, before, after, allowedFiles } = input;
  const reasons: string[] = [];
  if (path.isAbsolute(relativeFile) || relativeFile.split(/[\\/]/).some(p => p === '..' || p === '') || !allowedFiles.includes(relativeFile) || !/^__tests__\/.+\.[cm]?[jt]sx?$/.test(relativeFile)) reasons.push('File is outside the allowed test scope');
  if (before === after) reasons.push('No change');
  if (!after.trim()) reasons.push('Empty file');
  const added = after.split('\n').filter(line => !before.split('\n').includes(line)).join('\n');
  if (/\b(?:it|test|describe)\s*\.\s*(?:skip|only|todo)\b|\b(?:xit|xdescribe|xtest|fit|fdescribe)\s*\(/.test(added)) reasons.push('Test suppression or focus');
  if (/\b(?:retryTimes|jest\.retryTimes)\s*\(|\bretries\s*:/.test(added)) reasons.push('Retries can hide failures');
  const assertions = (s: string) => (s.match(/\bexpect\s*\(/g) || []).length;
  if (assertions(after) < assertions(before)) reasons.push('Assertion count decreased');
  if (/\.not\s*\.|\.toBe(?:Truthy|Defined)\s*\(/.test(added)) reasons.push('Potentially weakened assertion');
  if (/\b(?:eval|Function|exec|spawn|require\s*\(\s*['"](?:child_process|node:child_process))\b/.test(added)) reasons.push('Executable command or dynamic code added');
  return { ok: reasons.length === 0, reasons, fingerprint: createHash('sha256').update(relativeFile).update('\0').update(before).update('\0').update(after).digest('hex'), requiresReview: true };
}
