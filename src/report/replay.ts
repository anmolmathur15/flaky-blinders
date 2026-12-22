import { readFile } from 'node:fs/promises';
import type { ShiftEvent } from './markdown.js';

export async function readEvents(path: string): Promise<ShiftEvent[]> {
  const text = await readFile(path, 'utf8');
  const lines = text.split('\n');
  const events: ShiftEvent[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i]?.trim()) continue;
    try { events.push(JSON.parse(lines[i]!) as ShiftEvent); }
    catch (error) { if (i !== lines.length - 1) throw error; }
  }
  return events;
}
export async function replay(events: ShiftEvent[], seconds: number, output: (line: string) => void = console.log): Promise<void> {
  if (!Number.isFinite(seconds) || seconds < 0) throw new Error('Replay duration must be nonnegative');
  output('PLAYBACK — original timestamps; no actions are executed');
  if (!events.length) return;
  const start = Date.parse(events[0]!.timestamp);
  const end = Date.parse(events[events.length - 1]!.timestamp);
  let previous = 0;
  for (const event of events) {
    const offset = end > start ? Math.max(previous, Math.min(seconds * 1000, (Date.parse(event.timestamp) - start) / (end - start) * seconds * 1000)) : 0;
    if (offset > previous) await new Promise(resolve => setTimeout(resolve, offset - previous));
    previous = offset;
    output(`${event.timestamp} #${event.seq} ${event.agent} ${event.step}: ${event.outcome} ${event.message}`);
  }
}
