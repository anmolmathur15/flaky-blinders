import { byId, clock, countUntil, el, isLive, isMoment, shareAt, state, timeAt, useRun } from './core.js';
import { drawLanes, drawScene, paintNight, showLaneTip } from './night.js';
import { drawReport, drawSuspects, fillSuites, setUpSuspects } from './report.js';
import { setUpFilm, showFilm } from './film.js';
import { drawLog, filterByAgent, setUpLog, summarizeLog } from './log.js';

let frame = 0;
let logTimer = 0;

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  byId('play').textContent = state.now < state.end ? 'Carry on' : 'Replay the night';
}

/** Move the whole page to a time. The log waits for a pause because it is the slowest part. */
function goTo(time) {
  state.now = Math.min(state.end, Math.max(state.start, time));
  paintNight();
  clearTimeout(logTimer);
  logTimer = setTimeout(drawLog, 120);
}
function jump(time) {
  stop();
  goTo(time);
  stop();
}

function play() {
  if (frame) return stop();
  if (state.now >= state.end) goTo(state.start);
  byId('play').textContent = 'Pause';
  let previous = performance.now();
  let share = shareAt(state.now);
  const advance = now => {
    share += Math.max(0, now - previous) / (Number(byId('speed').value) * 1000);
    goTo(timeAt(share));
    previous = now;
    if (state.now >= state.end) return stop();
    frame = requestAnimationFrame(advance);
  };
  frame = requestAnimationFrame(advance);
}

function moment(direction) {
  const count = countUntil(state.now);
  const indexes = state.run.events.map((event, index) => isMoment(event) ? index : -1).filter(index => index >= 0);
  const next = direction > 0
    ? indexes.find(index => index >= count)
    : indexes.findLast(index => state.times[index] < state.now);
  const edge = direction > 0 ? state.end : state.start;
  jump(state.times[next] ?? edge);
}

function show(run, keepPlace) {
  const atEnd = !keepPlace || state.now >= state.end;
  useRun(run);
  if (atEnd) state.now = state.end;
  byId('sample').hidden = !run.sampleNote;
  byId('sample').textContent = run.sampleNote ?? '';
  byId('live').hidden = !isLive();
  fillSuites();
  showFilm();
  drawReport();
  drawSuspects();
  drawLanes();
  summarizeLog();
  goTo(state.now);
}

function fail(message) {
  byId('headline').textContent = 'No shift to show yet';
  byId('speech').textContent = message;
}

async function fetchRun(id) {
  const response = await fetch(`/api/runs/${id}`);
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

async function open(id) {
  try {
    show(await fetchRun(id), false);
  } catch (error) {
    fail(`This run could not be read. ${error.message}`);
  }
}

async function refresh() {
  const id = byId('run-select').value;
  if (!state.run || !isLive() || frame) return;
  try {
    const run = await fetchRun(id);
    if (run.events.length !== state.run.events.length || run.status !== state.run.status) show(run, true);
  } catch {
    byId('live').textContent = 'Lost contact with the dashboard server. Trying again';
  }
}

/** Generated run IDs begin with a date and time. Runs that a person named keep their name. */
const runLabel = id => {
  if (id === 'best-live-20261223-162100') return 'BEST · 10-minute rehearsal';
  const stamp = /^(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)-(\d{3}Z)/.exec(id);
  if (!stamp) return id;
  const time = new Date(`${stamp[1]}:${stamp[2]}:${stamp[3]}.${stamp[4]}`);
  return `${time.toLocaleDateString()} ${clock(time)}`;
};

async function start() {
  const embedded = byId('run-data');
  if (embedded) return show(JSON.parse(embedded.textContent), false);
  const runs = await (await fetch('/api/runs')).json();
  if (!runs.length) return fail('Put a run folder in runs, then reload this page.');
  const wanted = new URLSearchParams(location.search).get('run');
  byId('run-select').replaceChildren(...runs.map(id => el('option', { value: id }, runLabel(id))));
  byId('run-select').value = runs.includes(wanted) ? wanted : runs[0];
  byId('run-picker').hidden = false;
  byId('run-select').addEventListener('change', event => {
    stop();
    open(event.target.value).catch(error => fail(error.message));
  });
  setInterval(refresh, 10_000);
  return open(byId('run-select').value);
}

function setUp() {
  drawScene(filterByAgent);
  setUpFilm();
  setUpSuspects();
  setUpLog(time => { jump(time); byId('scene').scrollIntoView(); });
  byId('play').addEventListener('click', play);
  byId('previous-moment').addEventListener('click', () => moment(-1));
  byId('next-moment').addEventListener('click', () => moment(1));
  byId('scrub').addEventListener('input', event => jump(state.start + Number(event.target.value) / 1000 * (state.end - state.start)));
  byId('track').addEventListener('pointermove', event => { if (state.run) showLaneTip(event.clientX); });
  byId('track').addEventListener('pointerleave', () => { byId('lane-tip').hidden = true; });
  let width = window.innerWidth;
  window.addEventListener('resize', () => {
    if (!state.run || width === window.innerWidth) return;
    width = window.innerWidth;
    drawLanes();
    drawSuspects();
  });
}

setUp();
try {
  await start();
} catch (error) {
  fail(`The dashboard could not start. ${error.message}`);
}
