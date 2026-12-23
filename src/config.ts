import { parseArgs } from 'node:util';
import { resolve } from 'node:path';

export interface ShiftConfig {
  target: string;
  durationMs: number;
  maxAttempts: number;
  maxCases: number;
  maxModelRequests: number;
  intervalMs: number;
  timeoutMs: number;
  sourceUrl?: string;
  sonar?: { repository: string; projectKey: string };
}

export function duration(value: string): number {
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  if (!match) throw new Error('Use a duration such as 6h30m or 90s');
  const seconds = Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
  if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 86_400) throw new Error('Duration must be between 1 second and 24 hours');
  return seconds * 1000;
}

export function argumentsFor(argv: string[]) {
  const { positionals, values } = parseArgs({
    args: argv, allowPositionals: true, options: {
      'sonar-repo': { type: 'string' }, 'sonar-project': { type: 'string' },
      target: { type: 'string' }, duration: { type: 'string', default: '6h30m' },
      'max-attempts': { type: 'string', default: '2' }, 'max-cases': { type: 'string', default: '4' },
      'max-model-requests': { type: 'string', default: '48' },
      interval: { type: 'string', default: '12s' }, timeout: { type: 'string', default: '45s' },
      'run-id': { type: 'string' }, seconds: { type: 'string', default: '25' },
      'source-url': { type: 'string' }, port: { type: 'string', default: '4173' },
      'runs-dir': { type: 'string', default: 'runs' }, export: { type: 'string' }, help: { type: 'boolean', short: 'h' },
    },
  });
  const integer = (raw: string, key: string, min: number, max: number) => {
    const parsed = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
      throw new Error(`${key} must be an integer from ${min} to ${max}`);
    }
    return parsed;
  };
  if (positionals.length > 1) throw new Error('Expected one command');
  const runId = values['run-id'];
  if (runId && !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,80}$/.test(runId)) throw new Error('Invalid run ID');
  const target = values.target;
  const sourceUrl = values['source-url'];
  if (sourceUrl && !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(sourceUrl)) {
    throw new Error('Use a GitHub repository URL without a revision for --source-url');
  }
  const repository = values['sonar-repo'];
  const project = values['sonar-project'];
  if (repository !== undefined || project !== undefined) {
    if (positionals[0] !== 'run' || !target || !repository || !/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_][\w.-]{0,99}$/i.test(repository)) {
      throw new Error('Use --sonar-repo OWNER/NAME on a new run with --target');
    }
    if (project !== undefined && !/^[\w.:-]{1,200}$/.test(project)) throw new Error('Invalid --sonar-project key');
  }
  const config: ShiftConfig | undefined = target && {
    sonar: repository ? { repository, projectKey: project ?? repository.replace('/', '_') } : undefined,
    target: resolve(target), sourceUrl, durationMs: duration(values.duration),
    maxAttempts: integer(values['max-attempts'], '--max-attempts', 0, 5),
    maxCases: integer(values['max-cases'], '--max-cases', 1, 100),
    maxModelRequests: integer(values['max-model-requests'], '--max-model-requests', 1, 500),
    timeoutMs: duration(values.timeout), intervalMs: duration(values.interval),
  } || undefined;
  return { command: positionals[0], config, runId, seconds: integer(values.seconds, '--seconds', 0, 600), help: values.help,
    port: integer(values.port, '--port', 1024, 65_535), runsDir: values['runs-dir'], exportPath: values.export,
  };
}
