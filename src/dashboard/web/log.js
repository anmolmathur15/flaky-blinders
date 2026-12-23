import { AGENTS, byId, caseOf, clock, clockSeconds, describe, el, experimentOf, isMoment, isProblem, plural, state } from './core.js';
import { eventsSoFar, selectCase, showExperiment } from './report.js';

const PAGE = 60;
let limit = PAGE;

function matches(event, query, agent, kind) {
  if (agent && event.agent !== agent) return false;
  if (kind === 'moments' && !isMoment(event)) return false;
  if (kind === 'problems' && !isProblem(event)) return false;
  return !query || `${event.agent} ${event.step} ${event.outcome} ${event.message} ${describe(event)}`.toLowerCase().includes(query);
}

function entry(event, raw, onSeek) {
  const time = Date.parse(event.timestamp);
  const experiment = event.outcome !== 'started' && event.step === 'experiment' && experimentOf(event);
  const finding = isMoment(event) && caseOf(event);
  const text = raw ? `#${event.seq} ${event.step}: ${event.outcome} ${event.message}` : describe(event);
  return el('li', { class: isMoment(event) ? 'moment' : undefined },
    el('button', { type: 'button', class: 'time', title: `${event.timestamp}. Go to this moment`, onclick: () => onSeek(time) }, clockSeconds(time)),
    el('b', {}, event.agent),
    el('span', { class: raw ? 'raw' : undefined }, text),
    experiment && el('button', { type: 'button', class: 'link', onclick: () => showExperiment(experiment) }, 'Results'),
    finding && el('button', { type: 'button', class: 'link', onclick: () => { selectCase(finding.id); byId('report').scrollIntoView(); } }, 'Case'));
}

let seek = () => undefined;
export function drawLog(reset = false) {
  if (reset) limit = PAGE;
  const raw = byId('log-raw').checked;
  const query = byId('log-search').value.trim().toLowerCase();
  const found = eventsSoFar().filter(event => matches(event, query, byId('log-agent').value, byId('log-kind').value)).reverse();
  byId('entries').replaceChildren(...found.slice(0, limit).map(event => entry(event, raw, seek)));
  const upTo = state.now < state.end ? ` up to ${clock(state.now)}, where the replay stands` : '';
  byId('log-count').textContent = found.length ? `${plural(found.length, 'entry', 'entries')}${upTo}, newest first` : `No entries match${upTo}`;
  byId('more-log').hidden = found.length <= limit;
}

export function filterByAgent(name) {
  byId('log-agent').value = name;
  drawLog(true);
  byId('log').scrollIntoView();
}

export function setUpLog(onSeek) {
  seek = onSeek;
  byId('log-agent').replaceChildren(el('option', { value: '' }, 'All agents'), ...AGENTS.map(name => el('option', { value: name }, name)));
  for (const id of ['log-search', 'log-agent', 'log-kind', 'log-raw']) byId(id).addEventListener('input', () => drawLog(true));
  byId('more-log').addEventListener('click', () => { limit += PAGE; drawLog(); });
}

export function summarizeLog() {
  const origin = state.run.source === 'checkpoint' ? 'the saved checkpoint' : 'events.jsonl and the evidence folder';
  byId('log-summary').textContent = `${plural(state.run.events.length, 'timestamped entry', 'timestamped entries')} from ${clockSeconds(state.start)} to ${clockSeconds(state.end)}, read from ${origin}. Click a time to go to that moment.`;
}
