import { AGENTS, READY, byId, clock, clockSeconds, countUntil, describe, el, hasTargetWorkflow, isLive, isMoment, number, plural, state, svg, workflowFor } from './core.js';

export const LIT = '#ffd98a';
export const DARK = '#10191b';
export const CAP = 'M-27 -30 Q-30 -46 -8 -50 Q20 -54 26 -36 L38 -29 Q36 -24 24 -25 L-24 -25 Z';
export const BODY = 'M-44 40 Q-42 4 -14 0 L-10 -8 Q-20 -14 -20 -27 L20 -27 Q20 -14 10 -8 L14 0 Q42 4 44 40 Z';
export const PROPS = {
  Hunter: [['path', { d: 'M46 -4 h16 v5 h-16z M44 1 h20 l3 25 h-26z' }], ['path', { d: 'M49 6 h10 l2 15 h-14z', fill: '#fff3cf' }], ['path', { d: 'M47 -4 q7 -14 14 0', fill: 'none', stroke: DARK, 'stroke-width': 3 }]],
  Investigator: [['circle', { cx: 50, cy: -12, r: 13, fill: '#fff3cf', stroke: DARK, 'stroke-width': 5 }], ['path', { d: 'M40 -2 l-16 24 l7 4 l15 -25z' }]],
  Fixer: [['path', { d: 'M40 36 l8 -46 a12 12 0 1 1 11 1 l-9 47z' }], ['path', { d: 'M51 -29 l8 1 l-2 11 l-8 -1z', fill: LIT }]],
  Judge: [['path', { d: 'M34 -16 l26 -10 l6 15 l-26 10z M48 -6 l5 -2 l14 36 l-6 2z' }]],
  Reporter: [['path', { d: 'M20 6 l40 -8 l6 32 l-40 8z', fill: '#f6f1e4' }], ['path', { d: 'M27 11 l29 -6 l1 5 l-29 6z M29 21 l14 -3 l2 9 l-14 3z M48 17 l11 -2 M49 23 l11 -2', stroke: DARK, 'stroke-width': 2 }]],
};

const shapes = list => list.map(([tag, attributes]) => svg(tag, attributes));

function drawHeavens() {
  const stars = Array.from({ length: 70 }, (_, index) =>
    svg('circle', { cx: (index * 397) % 1200, cy: (index * index * 53) % 300, r: index % 7 === 0 ? 1.9 : 1.1, fill: '#e8f1ea' }));
  const chimneys = [[60, 210], [150, 160], [330, 235], [655, 185], [742, 225], [980, 150], [1085, 205]];
  const stack = ([x, y]) => svg('path', { d: `M${x} 520 L${x + 9} ${y} h26 L${x + 44} 520z M${x + 5} ${y - 8} h34 v10 h-34z` });
  const smoke = ([x, y], index) => svg('path', {
    d: `M${x + 10} ${y - 8} C${x - 6} ${y - 46} ${x + 74} ${y - 52} ${x + 62} ${y - 92} C${x + 58} ${y - 122} ${x + 150} ${y - 126} ${x + 190} ${y - 112 - index % 3 * 14} C${x + 128} ${y - 100} ${x + 104} ${y - 84} ${x + 96} ${y - 58} C${x + 88} ${y - 26} ${x + 40} ${y - 34} ${x + 34} ${y - 8}z`,
  });
  byId('heavens').replaceChildren(
    svg('g', { id: 'stars' }, stars),
    svg('g', { id: 'moon' }, svg('circle', { r: 34, fill: '#f0efd9' }), svg('circle', { cx: 8, cy: -4, r: 25, fill: '#d5dccb', opacity: 0.5 })),
    svg('circle', { id: 'sun', cx: 880, r: 62, fill: '#ffd9a0' }),
    svg('g', { fill: '#5b7b7c', opacity: 0.38 }, chimneys.filter((_, index) => index % 2 === 1).map((spot, index) => smoke(spot, index))),
    svg('g', { fill: '#1b3538' }, chimneys.map(spot => stack(spot)), svg('path', { d: 'M0 520 V360 L70 320 L140 360 L210 320 L280 360 V340 H440 V300 H600 V372 L660 338 L720 372 L780 338 L840 372 V318 H960 V352 H1200 V520z' })),
  );
}

function workshop(name, index) {
  const x = index * 240;
  const brick = ['#5a2f2a', '#4b2b2c', '#61352c', '#4f2d29', '#5b3230'][index];
  const top = [66, 48, 72, 40, 62][index];
  const courses = Array.from({ length: 9 }, (_, row) => `M${x} ${top + 34 + row * 24}h240`).join('');
  return svg('g', { class: 'workshop', 'data-agent': name },
    svg('path', { d: `M${x} 300 V${top + 14} L${x + 8} ${top} H${x + 232} L${x + 240} ${top + 14} V300z`, fill: brick }),
    svg('path', { d: courses, stroke: '#000', 'stroke-opacity': 0.16, 'stroke-width': 2 }),
    svg('path', { d: `M${x} ${top + 14} L${x + 8} ${top} H${x + 232} L${x + 240} ${top + 14}z`, fill: '#23211f' }),
    svg('path', { d: `M${x + 228} ${top + 14} h12 V300 h-12z`, fill: '#000', opacity: 0.22 }),
    svg('path', { class: 'glass', d: `M${x + 38} 244 V${top + 74} Q${x + 120} ${top + 26} ${x + 202} ${top + 74} V244z` }),
    svg('g', { class: 'figure', transform: `translate(${x + 112} 200) scale(1.1)`, fill: DARK }, svg('path', { d: BODY }), svg('path', { d: CAP }), shapes(PROPS[name])),
    svg('path', { d: `M${x + 120} ${top + 50} V166 M${x + 38} ${top + 92} H${x + 202}`, stroke: '#1b1918', 'stroke-width': 5, opacity: 0.8 }),
    svg('path', { d: `M${x + 30} 244 h180 v12 h-180z`, fill: '#2b2725' }),
    svg('path', { class: 'spill', d: `M${x + 44} 300 H${x + 196} L${x + 226} 330 H${x + 14}z` }));
}

function drawStreet() {
  byId('street').replaceChildren(
    svg('path', { d: 'M0 296 H1200 V330 H0z', fill: '#182325' }),
    ...AGENTS.map((name, index) => workshop(name, index)),
    svg('path', { d: 'M0 297 H1200 v5 H0z', fill: '#0c1314' }));
}

export function drawScene(onAgent) {
  drawHeavens();
  drawStreet();
  byId('crew').replaceChildren(...AGENTS.map(name => el('button', { type: 'button', 'data-agent': name, onclick: () => onAgent(name) },
    el('b', {}, name), el('span', {}))));
  byId('lane-names').replaceChildren(...AGENTS.map(name => el('span', {}, name)));
}

export const clamp = value => Math.min(1, Math.max(0, value));

function paintSky(progress) {
  const dawn = clamp((progress - 0.72) / 0.28);
  byId('dawn').style.opacity = dawn;
  byId('stars').setAttribute('opacity', 1 - dawn);
  byId('moon').setAttribute('transform', `translate(${430 + progress * 420} ${250 - Math.sin(progress * Math.PI) * 60 + dawn * 60})`);
  byId('moon').setAttribute('opacity', 1 - dawn * 0.75);
  byId('sun').setAttribute('cy', 470 - dawn * 175);
}

/** The latest notable event speaks for a while. Otherwise the latest event does. */
function speaker(count) {
  const span = (state.end - state.start) * 0.012;
  for (let index = count - 1; index >= 0 && state.now - state.times[index] < span; index--) {
    if (isMoment(state.run.events[index])) return state.run.events[index];
  }
  return state.run.events[count - 1];
}

function busyAgents(count) {
  const span = Math.max(4000, (state.end - state.start) * 0.008);
  const busy = new Set();
  for (let index = count - 1; index >= 0 && state.now - state.times[index] < span; index--) busy.add(state.run.events[index].agent);
  return busy;
}

function countsAt(count) {
  const totals = { experiments: 0, results: 0, cases: 0, confirmed: 0, ready: 0, byAgent: {} };
  for (const event of state.run.events.slice(0, count)) {
    totals.byAgent[event.agent] = (totals.byAgent[event.agent] ?? 0) + 1;
    const experiment = event.outcome !== 'started' && event.step === 'experiment' && state.byEvidence.get(event.artifact);
    if (experiment) {
      totals.experiments++;
      totals.results += experiment.passed + experiment.failed;
    }
    if (event.step === 'discovery') totals.cases++;
    if (event.step === 'isolation' && event.outcome === 'confirmed') totals.confirmed++;
    if (event.step === 'verdict' && event.outcome === READY) totals.ready++;
  }
  return totals;
}

function headline(totals, finished) {
  if (!finished) return totals.cases ? `${plural(totals.cases, 'flaky test')} caught so far` : 'The night shift is on';
  if (totals.ready) return `Good morning. ${number(totals.ready)} ${totals.ready === 1 ? 'repair is' : 'repairs are'} ready for you`;
  return totals.cases ? `Good morning. ${number(totals.cases)} flaky tests need a look` : 'Good morning. No flaky tests turned up';
}

const endNote = () => state.run.status === 'completed' ? 'end of shift' : `shift ${state.run.status}`;

export function paintNight() {
  const count = countUntil(state.now);
  const progress = clamp((state.now - state.start) / (state.end - state.start));
  const finished = progress === 1 && !isLive();
  const totals = countsAt(count);
  const event = speaker(count);
  const busy = busyAgents(count);
  paintSky(isLive() ? Math.min(progress, 0.7) : progress);
  for (const node of document.querySelectorAll('[data-agent]')) {
    const name = node.dataset.agent;
    node.classList.toggle('lit', busy.has(name));
    node.classList.toggle('speaking', event?.agent === name);
    const label = node.querySelector('span');
    if (label) label.textContent = `${number(totals.byAgent[name] ?? 0)} log entries`;
  }
  byId('headline').textContent = headline(totals, finished);
  byId('speech').replaceChildren(...(event ? [el('b', {}, event.agent), ' ', describe(event)] : []));
  const workflow = byId('workflow');
  workflow.hidden = !hasTargetWorkflow(state.run);
  if (!workflow.hidden) {
    const history = { events: state.run.events.slice(0, count) };
    const lastRepair = history.events.findLast(item => item.step === 'repair' && item.outcome === 'started');
    const attempt = Number(/\battempt (\d+)\b/i.exec(lastRepair?.message ?? '')?.[1]);
    const recorded = attempt && lastRepair?.caseId ? workflowFor(history, lastRepair.caseId, attempt) : workflowFor(history);
    workflow.replaceChildren(
      el('strong', {}, 'External workflow'),
      el('span', {}, `Tirion: ${recorded.tirion ? 'repair requested' : 'not yet recorded'}`),
      recorded.pullRequest ? el('a', { href: recorded.pullRequest, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub: recorded PR') : el('span', {}, 'GitHub PR: not recorded yet'),
      el('span', {}, `Target SonarQube: ${recorded.gate}`),
      el('span', {}, 'No automatic merge'));
  }
  byId('clock').textContent = clock(state.now);
  byId('clock-note').textContent = finished ? endNote() : `${Math.round(progress * 100)}% of the shift`;
  byId('playhead').style.left = `${progress * 100}%`;
  byId('scrub').value = String(Math.round(progress * 1000));
  byId('scrub').setAttribute('aria-valuetext', clockSeconds(state.now));
  const tally = [['Experiments', totals.experiments], ['Test results', totals.results], ['Flaky tests', totals.cases], ['Causes confirmed', totals.confirmed], ['Repairs ready', totals.ready]];
  byId('tally').replaceChildren(...tally.map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, number(value)))));
}

export function drawLanes() {
  const canvas = byId('lane-canvas');
  const { width, height } = canvas.parentElement.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext('2d');
  context.scale(scale, scale);
  const lane = height / AGENTS.length;
  context.fillStyle = 'rgba(255,255,255,.09)';
  AGENTS.forEach((_, index) => context.fillRect(0, (index + 1) * lane - 1, width, 1));
  const position = index => (state.times[index] - state.start) / (state.end - state.start) * (width - 3);
  context.fillStyle = 'rgba(159,199,192,.6)';
  state.run.events.forEach((event, index) => {
    if (!isMoment(event)) context.fillRect(position(index), AGENTS.indexOf(event.agent) * lane + lane * 0.3, 1.5, lane * 0.45);
  });
  context.fillStyle = '#ff8a62';
  state.run.events.forEach((event, index) => {
    if (isMoment(event)) context.fillRect(position(index), AGENTS.indexOf(event.agent) * lane + lane * 0.1, 3, lane * 0.8);
  });
  const labels = width < 500 ? 3 : 6;
  byId('hours').replaceChildren(...Array.from({ length: labels }, (_, index) =>
    el('span', {}, clock(state.start + (state.end - state.start) * index / (labels - 1)))));
}

export function showLaneTip(clientX) {
  const box = byId('track').getBoundingClientRect();
  const share = clamp((clientX - box.left) / box.width);
  const time = state.start + share * (state.end - state.start);
  const count = Math.max(1, countUntil(time));
  const reach = (state.end - state.start) * 6 / box.width;
  let index = count - 1;
  state.times.forEach((value, candidate) => {
    if (isMoment(state.run.events[candidate]) && Math.abs(value - time) < reach) index = candidate;
  });
  const event = state.run.events[index];
  const tip = byId('lane-tip');
  tip.hidden = !event;
  if (!event) return;
  tip.textContent = `${clockSeconds(state.times[index])} ${event.agent}: ${describe(event).slice(0, 140)}`;
  tip.style.left = `${Math.min(Math.max(share * box.width - 120, 0), Math.max(0, box.width - 260))}px`;
}
