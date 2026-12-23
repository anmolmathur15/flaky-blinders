import { randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface ShiftEvent {
  seq: number;
  timestamp: string;
  runId: string;
  agent: string;
  step: string;
  outcome: string;
  message: string;
  caseId?: string;
  artifact?: string;
  qualityGate?: string;
  pullRequest?: string;
}

export function atomicText(path: string, text: string): void {
  const parent = dirname(path);
  const temporary = join(parent, `.${basename(path)}.${randomUUID()}.tmp`);
  try {
    const file = openSync(temporary, 'wx', 0o600);
    try {
      writeFileSync(file, text, 'utf8');
      fsyncSync(file);
    } finally {
      closeSync(file);
    }
    renameSync(temporary, path);
    const directory = openSync(parent, 'r');
    try {
      fsyncSync(directory);
    } finally {
      closeSync(directory);
    }
  } catch (error) {
    try { unlinkSync(temporary); } catch { /* Preserve the original I/O error. */ }
    throw error;
  }
}

export class RunStore<State extends { runId: string; events: ShiftEvent[] }> {
  readonly dir: string;

  constructor(dir: string) {
    this.dir = resolve(dir);
  }

  read(): State {
    const state = JSON.parse(readFileSync(join(this.dir, 'checkpoint.json'), 'utf8')) as State;
    if (state?.runId !== basename(this.dir) || !Array.isArray(state.events) ||
        state.events.some((event, index) => event?.seq !== index + 1 || event.runId !== state.runId)) {
      throw new Error('Invalid run checkpoint identity or event sequence');
    }
    return state;
  }

  save(state: State): void {
    // The checkpoint is authoritative. Rewriting the projection repairs a missing or partial log on resume.
    atomicText(join(this.dir, 'checkpoint.json'), JSON.stringify(state));
    atomicText(join(this.dir, 'events.jsonl'), state.events.map(event => JSON.stringify(event) + '\n').join(''));
  }

  lock(): () => void {
    mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    const connection = new DatabaseSync(join(this.dir, 'owner.sqlite'));
    try {
      // The OS releases SQLite write locks when a process exits or is killed.
      connection.exec('PRAGMA busy_timeout = 0; BEGIN IMMEDIATE;');
    } catch (error) {
      connection.close();
      throw new Error('Another process owns this run or the run database cannot be locked', { cause: error });
    }
    return () => connection.close();
  }
}
