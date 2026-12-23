import { AGENTS, READY, attemptEvents, byId, clock, duration, el, hasTargetWorkflow, number, plural, state, workflowFor } from './core.js';
import { BODY, CAP, DARK, LIT, PROPS, clamp } from './night.js';

/** A 30-second film drawn from the run itself, so its numbers always match the report. */
const LENGTH = 30;
const SCENES = { night: 0, hunt: 4.5, narrow: 10.5, repair: 15.5, judge: 20, morning: 25.2 };
const PASS = '#7fd0c1';
const FAIL = '#ff7a59';
const CHALK = '#f2f5ef';
const MUTED = '#9fc7c0';
const DISPLAY = '"League Gothic", "Arial Narrow", Impact, sans-serif';
const PLAIN = '"Libre Franklin", Arial, sans-serif';
const CODE = 'ui-monospace, Menlo, Consolas, monospace';
const HUB = { x: 335, y: 345 };
const SEATS = { Hunter: [335, 150], Investigator: [548, 285], Fixer: [467, 500], Judge: [203, 500], Reporter: [122, 285] };
const PANEL = { x: 690, y: 165, width: 540 };

let film;
let playing = 0;
let position = 0;

const between = (time, from, to) => clamp((time - from) / (to - from));
const ease = value => 1 - (1 - value) ** 3;

function trialLengths(finding) {
  const target = state.run.tests.findIndex(test => test.id === finding.testId);
  const failing = state.run.experiments.filter(item => item.caseId === finding.id && item.agent === 'Investigator' && item.results[target] === 'F');
  return [...new Set(failing.map(item => item.executed?.length ?? 0).filter(Boolean))].sort((a, b) => b - a).slice(0, 5);
}

const eventTime = (finding, step) => state.times[state.run.events.findLastIndex(event => event.caseId === finding.id && event.step === step)] ?? state.start;

/** Follow the case with the longest path from many tests to few. */
function gather() {
  const { run } = state;
  const best = hasTargetWorkflow(run);
  const investigated = run.cases.filter(item => item.cause && item.repairs.length);
  const score = item => (item.status === READY ? 1000 : 0) + (trialLengths(item)[0] ?? 0) * 10 + item.repairs.length;
  const lead = investigated.sort((a, b) => score(b) - score(a))[0] ?? (best ? run.cases.find(item => item.cause) ?? run.cases[0] : undefined);
  if (!lead) return undefined;
  const verdicts = run.events.filter(event => event.step === 'verdict').map(event => event.outcome === READY);
  const ready = run.cases.filter(item => item.status === READY).length;
  const observed = run.cases.filter(item => item.status === 'observed').length;
  const patch = lead.repairs.at(-1)?.diffText ?? '';
  const flaky = new Set(run.cases.map(item => item.testId));
  const attempt = lead.repairs.at(-1)?.attempt ?? Number(/\battempt (\d+)\b/i.exec(run.events.findLast(event => event.caseId === lead.id && event.step === 'repair' && event.outcome === 'started')?.message ?? '')?.[1]);
  const workflow = workflowFor(run, lead.id, attempt || undefined);
  const decision = attempt ? attemptEvents(run, lead.id, attempt).findLast(event => event.step === 'verdict')?.outcome : undefined;
  return {
    lead, best, workflow, decision, verdicts, ready, observed, open: run.cases.length - ready - observed, approved: verdicts.filter(Boolean).length,
    lengths: trialLengths(lead), flaky: run.tests.map(test => flaky.has(test.id)),
    patch: patch.split('\n').filter(line => !/^(---|\+\+\+|@@)/.test(line) && line.trim()).slice(0, 8),
    results: run.experiments.reduce((sum, item) => sum + item.passed + item.failed, 0),
    clocks: [[SCENES.night, state.start], [SCENES.hunt, state.start], [SCENES.narrow, eventTime(lead, 'isolation')],
      [SCENES.repair, eventTime(lead, 'repair')], [SCENES.judge, eventTime(lead, 'verdict')], [SCENES.morning, state.end]],
  };
}

function captions() {
  return [
    [SCENES.night, film.best ? 'One orchestrator, built on Omega, coordinates five agents' : 'One orchestrator, built on Omega, runs five agents all night'],
    [SCENES.hunt, 'It sends the Hunter to rerun the same tests in shuffled orders'],
    [SCENES.narrow, film.best && !film.lead.cause ? 'A cause has not been confirmed in the recorded evidence' : 'The Investigator removes tests until only the cause is left'],
    [SCENES.repair, film.best && !film.patch.length ? 'A candidate patch is not available in the recorded evidence' : 'The Fixer hands the evidence to Tirion, which writes a patch'],
    [SCENES.judge, film.best ? 'The report shows the recorded Jest and target SonarQube evidence' : 'The Judge retests every patch. A bad one is rejected'],
    [SCENES.morning, film.best ? 'The Reporter hands the recorded decision to a person' : 'By morning, the Reporter has your decisions ready'],
  ];
}

/** Each delivery travels through the orchestrator. */
function deliveries() {
  const { run } = state;
  const rejected = film.verdicts.includes(false);
  return [
    ['hub', 'Hunter', 4.4, 5.4, 'Shuffle the tests', LIT],
    ['Hunter', 'hub', 8.9, 9.8, plural(run.cases.length, 'flaky test'), FAIL],
    ['hub', 'Investigator', 10, 10.9, 'Find the cause', LIT],
    ['Investigator', 'hub', 13.9, 14.8, film.best && !film.lead.cause ? 'Not confirmed' : 'Cause found', film.best && !film.lead.cause ? LIT : PASS],
    ['hub', 'Fixer', 15, 15.9, 'Repair this', LIT],
    ['Fixer', 'hub', 18.5, 19.3, film.best && !film.patch.length ? 'Not recorded' : 'New patch', film.best && !film.patch.length ? LIT : PASS],
    ['hub', 'Judge', 19.4, 20.2, 'Check it', LIT],
    ...(rejected && !film.best ? [['Judge', 'hub', 21, 21.6, 'Rejected', FAIL], ['hub', 'Fixer', 21.6, 22.2, 'Try again', FAIL], ['Fixer', 'hub', 22.4, 22.9, 'Better patch', PASS], ['hub', 'Judge', 22.9, 23.4, 'Check again', LIT]] : []),
    ['Judge', 'hub', 24, 24.7, film.best ? (film.decision === READY ? 'Ready to review' : film.decision ? 'Decision recorded' : 'Not recorded') : (film.approved ? 'Approved' : 'Needs a person'), (film.best ? film.decision === READY : film.approved) ? PASS : LIT],
    ['hub', 'Reporter', 24.8, 25.6, 'Write it up', LIT],
  ];
}

function write(context, text, x, y, size, options = {}) {
  context.font = `${options.weight ?? 400} ${size}px ${options.font ?? PLAIN}`;
  context.fillStyle = options.color ?? CHALK;
  context.textAlign = options.align ?? 'left';
  context.fillText(text, x, y, options.width);
}
function block(context, x, y, width, height, color, radius = 4) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x, y, Math.max(0, width), height, radius);
  context.fill();
}

function backdrop(context, time) {
  const dawn = ease(between(time, 23.5, 28));
  const sky = (top, bottom, alpha) => {
    const gradient = context.createLinearGradient(0, 0, 0, 720);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    context.globalAlpha = alpha;
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1280, 720);
  };
  sky('#0a1f23', '#1a4245', 1);
  sky('#1d4348', '#9a5b50', dawn);
  context.globalAlpha = 1 - dawn;
  for (let index = 0; index < 46; index++) block(context, (index * 397) % 1280, (index * index * 53) % 560, 3, 3, '#cfe3dc', 1.5);
  context.globalAlpha = 1;
  context.fillStyle = '#0c1719';
  context.fillRect(0, 622, 1280, 98);
}

function drawFigure(context, name) {
  context.fillStyle = DARK;
  context.fill(new Path2D(BODY));
  context.fill(new Path2D(CAP));
  for (const [tag, shape] of PROPS[name]) {
    const path = tag === 'circle' ? new Path2D() : new Path2D(shape.d);
    if (tag === 'circle') path.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
    context.fillStyle = shape.fill ?? DARK;
    if (shape.fill !== 'none') context.fill(path);
    if (!shape.stroke) continue;
    context.strokeStyle = shape.stroke;
    context.lineWidth = shape['stroke-width'];
    context.stroke(path);
  }
}

function drawSeat(context, name, lit) {
  const [x, y] = SEATS[name];
  context.save();
  context.beginPath();
  context.arc(x, y, 62, 0, Math.PI * 2);
  context.fillStyle = lit ? LIT : '#36585a';
  context.fill();
  context.lineWidth = lit ? 7 : 4;
  context.strokeStyle = lit ? CHALK : '#5d8481';
  context.stroke();
  context.clip();
  context.translate(x - 10, y + 24);
  context.globalAlpha = lit ? 1 : 0.65;
  drawFigure(context, name);
  context.restore();
  write(context, name, x, name === 'Hunter' ? y - 76 : y + 97, 34, { font: DISPLAY, align: 'center', color: lit ? LIT : CHALK });
}

const place = name => name === 'hub' ? [HUB.x, HUB.y] : SEATS[name];

function drawCrew(context, time) {
  const trips = deliveries();
  const current = trips.findLast(trip => time >= trip[2]);
  const working = new Set(current ? [current[0], current[1]] : []);
  for (const name of AGENTS) {
    const [x, y] = SEATS[name];
    context.strokeStyle = working.has(name) ? LIT : '#5d8481';
    context.lineWidth = working.has(name) ? 6 : 3;
    context.beginPath();
    context.moveTo(HUB.x, HUB.y);
    context.lineTo(x, y);
    context.stroke();
  }
  AGENTS.forEach((name, index) => drawSeat(context, name, working.has(name) || (time < 4.3 && time > 0.5 + index * 0.6)));
  const pulse = 74 + Math.sin(time * 5) * 3;
  context.beginPath();
  context.arc(HUB.x, HUB.y, pulse, 0, Math.PI * 2);
  context.fillStyle = '#ff8a62';
  context.fill();
  write(context, 'Orchestrator', HUB.x, HUB.y + 4, 33, { font: DISPLAY, align: 'center', color: '#2a0d03' });
  write(context, 'on Omega', HUB.x, HUB.y + 32, 22, { align: 'center', color: '#2a0d03', weight: 600 });
  for (const trip of trips) if (time >= trip[2] && time <= trip[3] + 0.25) drawDelivery(context, trip, time);
}

function drawDelivery(context, [from, to, start, end, label, color], time) {
  const share = ease(between(time, start, end));
  const [[fromX, fromY], [toX, toY]] = [place(from), place(to)];
  const x = fromX + (toX - fromX) * share;
  const y = fromY + (toY - fromY) * share;
  context.font = `700 25px ${PLAIN}`;
  const width = context.measureText(label).width + 34;
  const left = Math.min(Math.max(8, x - width / 2), 668 - width);
  block(context, left, y - 24, width, 48, color, 24);
  write(context, label, left + width / 2, y + 9, 25, { weight: 700, align: 'center', color: '#1d1207' });
}

/** A separate service rail keeps external tools distinct from the five Omega roles. */
function drawServices(context, time) {
  const { workflow } = film;
  if (!film.best) return;
  const services = [
    ['Tirion', workflow.tirion && time >= 15.5 && time < 20],
    ['GitHub', Boolean(workflow.pullRequest) && time >= 20.5 && time < 22.5],
    ['SonarQube', Boolean(workflow.gateEvent) && time >= 22 && time < 25.2],
  ];
  const handoff = time >= 16 && time < 19 ? ['Fixer', 0, 16, 19]
    : time >= 20.5 && time < 22 && workflow.pullRequest ? ['Judge', 1, 20.5, 22]
      : time >= 22 && time < 24 && workflow.gateEvent ? ['Judge', 2, 22, 24] : undefined;
  if (handoff && (handoff[1] !== 0 || workflow.tirion)) {
    const [agent, index, start, end] = handoff;
    const [x, y] = SEATS[agent];
    const targetX = 779 + index * 170;
    const progress = ease(between(time, start, end));
    context.strokeStyle = LIT;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(targetX, 45);
    context.stroke();
    context.beginPath();
    context.arc(x + (targetX - x) * progress, y + (45 - y) * progress, 8, 0, Math.PI * 2);
    context.fillStyle = LIT;
    context.fill();
  }
  services.forEach(([name, active], index) => {
    const x = 702 + index * 170;
    block(context, x, 20, 155, 50, active ? LIT : '#315655', 8);
    write(context, name, x + 77, 53, 24, { align: 'center', weight: 700, color: active ? DARK : CHALK });
    write(context, ['Fixer → candidate', 'Jest → target PR', 'PR head → Judge'][index], x + 77, 92, 18, { align: 'center', color: active ? LIT : MUTED });
    if (index < services.length - 1) write(context, '›', x + 163, 54, 28, { align: 'center', color: MUTED });
  });
}

function sceneNight(context, time) {
  const grow = ease(between(time, 0.4, 3.4));
  const figures = [[duration((state.end - state.start) * grow), 'of unattended work'], [number(Math.round(state.run.experiments.length * grow)), 'experiments'], [number(Math.round(film.results * grow)), 'test results']];
  figures.forEach(([value, label], index) => {
    write(context, value, PANEL.x, 215 + index * 145, 104, { font: DISPLAY });
    write(context, label, PANEL.x, 253 + index * 145, 29, { color: MUTED });
  });
}

function sceneHunt(context, time) {
  const columns = Math.ceil(Math.sqrt(film.flaky.length * 1.5));
  const size = Math.min(PANEL.width / columns, 380 / Math.ceil(film.flaky.length / columns));
  const shown = between(time, 5.6, 8.8);
  let found = 0;
  film.flaky.forEach((flaky, index) => {
    // Flaky tests keep changing colour. The colour each one settles on is the finding.
    const caught = flaky && ((index * 67) % film.flaky.length) / film.flaky.length < shown;
    if (caught) found++;
    const flicker = flaky && !caught && time > 5.4 && Math.sin(time * 9 + index * 5) > 0.55;
    block(context, PANEL.x + (index % columns) * size, PANEL.y + 25 + Math.floor(index / columns) * size, size - 5, size - 5, caught || flicker ? FAIL : '#3f716e');
  });
  heading(context, `${number(found)} of ${plural(film.flaky.length, 'test')} changed ${found === 1 ? 'its' : 'their'} result`);
}

function heading(context, text) {
  write(context, text, PANEL.x, 135, 48, { font: DISPLAY, width: PANEL.width });
}

function sceneNarrow(context, time) {
  const { lengths } = film;
  heading(context, film.best && !film.lead.cause ? 'Cause not confirmed' : lengths.length > 1 ? `From ${lengths[0]} tests down to ${lengths.at(-1)}` : 'The smallest order that still fails');
  write(context, film.lead.fullName, PANEL.x, 178, 25, { color: MUTED, width: PANEL.width });
  const gap = 380 / Math.max(3, lengths.length);
  lengths.forEach((length, index) => {
    const grow = ease(between(time, 11 + index * 0.6, 11.7 + index * 0.6));
    if (!grow) return;
    const y = 215 + index * gap;
    const width = length / lengths[0] * 400 * grow;
    block(context, PANEL.x, y, width, gap - 24, index === lengths.length - 1 ? FAIL : '#a65644');
    write(context, plural(length, 'test'), PANEL.x + width + 14, y + gap / 2 - 2, 30, { weight: 700 });
  });
}

function sceneRepair(context, time) {
  heading(context, 'Tirion’s patch');
  write(context, film.lead.suite, PANEL.x, 178, 25, { color: MUTED, width: PANEL.width });
  block(context, PANEL.x, 200, PANEL.width, 390, '#0c1719', 8);
  if (!film.patch.length) return write(context, 'The patch file is not in this folder', PANEL.x + 24, 260, 27);
  const typed = between(time, 15.9, 18.4) * film.patch.length;
  film.patch.forEach((line, index) => {
    const share = clamp(typed - index);
    if (!share) return;
    const y = 216 + index * 45;
    if (line[0] === '+') block(context, PANEL.x + 8, y, PANEL.width - 16, 41, '#1f5a4c', 3);
    if (line[0] === '-') block(context, PANEL.x + 8, y, PANEL.width - 16, 41, '#7a2c1d', 3);
    const text = line.length > 37 ? line.slice(0, 36) + '…' : line;
    write(context, text.slice(0, Math.ceil(text.length * share)), PANEL.x + 18, y + 28, 23, { font: CODE });
  });
}

function sceneJudge(context, time) {
  if (film.best) {
    const { gate, gateEvent, pullRequest } = film.workflow;
    heading(context, 'Target verification');
    const rows = [
      ['Jest', 'See checks in the report'],
      ['GitHub', pullRequest ? `PR #${pullRequest.split('/').at(-1)} recorded` : 'PR not recorded'],
      ['SonarQube', `Target gate: ${gate}`],
      ['Decision', film.decision ?? 'Not recorded'],
    ];
    rows.forEach(([name, value], index) => {
      const y = 205 + index * 82;
      write(context, name, PANEL.x, y, 31, { weight: 700, color: MUTED });
      write(context, value, PANEL.x + 190, y, 27, { width: 345, color: index === 2 && gate === 'failed' ? FAIL : CHALK });
    });
    write(context, gateEvent?.qualityGate ?? gateEvent?.message ?? 'No target gate event recorded', PANEL.x, 570, 20, { color: MUTED, width: PANEL.width });
    return;
  }
  const { verdicts, approved } = film;
  heading(context, `${plural(verdicts.length, 'patch', 'patches')} judged, ${number(approved)} approved`);
  const columns = Math.min(6, Math.max(4, Math.ceil(verdicts.length / 2)));
  const size = Math.min(86, 380 / Math.ceil(verdicts.length / columns));
  const shown = between(time, 20.4, 24) * verdicts.length;
  verdicts.forEach((good, index) => {
    const share = ease(clamp(shown - index));
    if (!share) return;
    const x = PANEL.x + (index % columns) * (size + 4);
    const y = 175 + Math.floor(index / columns) * (size + 4);
    block(context, x + (1 - share) * size / 2, y + (1 - share) * size / 2, (size - 4) * share, (size - 4) * share, good ? PASS : '#a65644', 6);
    write(context, good ? '✓' : '✕', x + size / 2 - 2, y + size * 0.66, size * 0.5, { align: 'center', weight: 700, color: good ? '#0c2a26' : CHALK });
  });
  const top = 215 + Math.ceil(verdicts.length / columns) * (size + 4);
  [[PASS, 'Approved after five separate checks'], ['#a65644', 'Rejected, with the reason kept']].forEach(([color, text], index) => {
    block(context, PANEL.x, top + index * 48, 28, 28, color);
    write(context, text, PANEL.x + 42, top + 24 + index * 48, 27);
  });
}

function sceneMorning(context, time) {
  heading(context, `${plural(state.run.cases.length, 'flaky test')} sorted for you`);
  const rows = [[film.ready, film.ready === 1 ? 'repair ready to review' : 'repairs ready to review', PASS], [film.open, film.open === 1 ? 'case needs a person' : 'cases need a person', LIT], [film.observed, 'seen, not investigated yet', '#86a5a2']];
  const most = Math.max(...rows.map(row => row[0]), 1);
  rows.forEach(([value, label, color], index) => {
    const grow = ease(between(time, 25.6 + index * 0.4, 26.8 + index * 0.4));
    const y = 175 + index * 138;
    write(context, number(Math.round(value * grow)), PANEL.x, y + 66, 78, { font: DISPLAY });
    write(context, label, PANEL.x + 90, y + 32, 29);
    block(context, PANEL.x + 90, y + 48, value / most * 440 * grow, 26, color);
  });
}

function drawFilm() {
  const canvas = byId('film-canvas');
  const context = canvas.getContext('2d');
  // Before it starts, the film shows its opening figures under the start button.
  const time = byId('film-start').hidden ? position : 4.2;
  context.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0);
  backdrop(context, time);
  drawCrew(context, time);
  drawServices(context, time);
  const stage = Object.values(SCENES).findLastIndex(start => time >= start);
  const began = Object.values(SCENES)[stage];
  context.save();
  context.globalAlpha = began ? between(time, began, began + 0.35) : 1;
  [sceneNight, sceneHunt, sceneNarrow, sceneRepair, sceneJudge, sceneMorning][stage](context, time);
  context.restore();
  if (!film.best) write(context, clock(film.clocks.findLast(([start]) => time >= start)[1]), 1240, 62, 46, { font: DISPLAY, align: 'right', color: LIT });
  write(context, captions()[stage][1], 640, 684, 46, { font: DISPLAY, align: 'center', width: 1200 });
  byId('film-scrub').value = String(position);
  byId('film-time').textContent = `${Math.floor(position)} of ${LENGTH} seconds`;
}

function pauseFilm() {
  cancelAnimationFrame(playing);
  playing = 0;
  byId('film-play').textContent = position >= LENGTH ? 'Watch again' : 'Play';
  byId('film-start').hidden = position > 0;
}

function playFilm() {
  if (playing) return pauseFilm();
  if (position >= LENGTH) position = 0;
  byId('film-start').hidden = true;
  byId('film-play').textContent = 'Pause';
  let previous = performance.now();
  const step = now => {
    position = Math.min(LENGTH, position + Math.max(0, now - previous) / 1000);
    previous = now;
    drawFilm();
    if (position >= LENGTH) return pauseFilm();
    playing = requestAnimationFrame(step);
  };
  playing = requestAnimationFrame(step);
}

export function showFilm() {
  if (playing) pauseFilm();
  position = 0;
  byId('film-start').hidden = false;
  film = gather();
  byId('film').hidden = !film;
  if (!film) return pauseFilm();
  byId('film-title').textContent = film.best ? 'BEST in 30 seconds · condensed narrative' : 'The night in 30 seconds';
  const workflow = film.workflow;
  byId('film-story').replaceChildren(...captions().map(([, text]) => el('li', {}, `${text}.`)),
    ...(film.best ? [el('li', {}, `Condensed narrative, not a timestamped replay. Recorded external workflow: Tirion ${workflow.tirion ? 'requested' : 'not recorded'}; GitHub PR ${workflow.pullRequest ? `#${workflow.pullRequest.split('/').at(-1)} recorded` : 'not recorded'}; target SonarQube ${workflow.gate}. No automatic merge.`)] : []),
    el('li', {}, film.best
      ? `The result: ${plural(state.run.cases.length, 'flaky test')}, ${plural(film.verdicts.length, 'patch', 'patches')} judged and ${number(film.ready)} ready for human review.`
      : `The result: ${plural(state.run.cases.length, 'flaky test')}, ${plural(film.verdicts.length, 'patch', 'patches')} judged and ${number(film.approved)} approved.`));
  drawFilm();
}

export function setUpFilm() {
  byId('film-play').addEventListener('click', playFilm);
  byId('film-start').addEventListener('click', playFilm);
  byId('film-canvas').addEventListener('click', playFilm);
  byId('film-scrub').addEventListener('input', event => {
    position = Number(event.target.value);
    pauseFilm();
    byId('film-start').hidden = true;
    drawFilm();
  });
  const full = byId('film-full');
  full.hidden = !document.fullscreenEnabled;
  full.addEventListener('click', () => byId('film-canvas').requestFullscreen().catch(() => { full.hidden = true; }));
  // The first frame is drawn before the lettering has loaded.
  document.fonts.ready
    .then(() => { if (film) drawFilm(); })
    .catch(() => { /* The film stays readable in the fallback lettering. */ });
}
