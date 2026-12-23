import { readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { atomicText } from '../runtime/store.js';
import { isRunId, listRuns, loadRun, type DashboardRun } from './model.js';

const web = new URL('../../src/dashboard/web/', import.meta.url);
// Dependency order matters: the export joins these modules into one script.
const scripts = ['core.js', 'night.js', 'film.js', 'report.js', 'log.js', 'app.js'];
const fonts = ['league-gothic.woff2', 'libre-franklin.woff2'];
const assets = new Map([
  ['/', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/styles.css', { file: 'styles.css', type: 'text/css; charset=utf-8' }],
  ...scripts.map(file => ['/' + file, { file, type: 'text/javascript; charset=utf-8' }] as const),
  ...fonts.map(file => ['/fonts/' + file, { file: 'fonts/' + file, type: 'font/woff2' }] as const),
]);
const json = 'application/json; charset=utf-8';
const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'";

const asset = (file: string) => readFileSync(new URL(file, web));

/** Loading a long run is slow, so keep the last one until its files change. */
function cachedLoader(runsDir: string): (runId: string) => { body: string; tag: string } {
  let cached = { key: '', body: '' };
  return runId => {
    const stamps = ['checkpoint.json', 'events.jsonl'].map(file =>
      statSync(join(runsDir, runId, file), { throwIfNoEntry: false })?.mtimeMs ?? 0);
    const key = [runId, ...stamps].join('|');
    if (cached.key !== key) cached = { key, body: JSON.stringify(loadRun(runsDir, runId)) };
    return { body: cached.body, tag: `"${key}"` };
  };
}

function send(response: ServerResponse, status: number, type: string, body: string | Buffer, tag?: string): void {
  response.writeHead(status, {
    'content-type': type, 'cache-control': 'no-cache', 'content-security-policy': policy,
    'x-content-type-options': 'nosniff', ...(tag && { etag: tag }),
  });
  response.end(body);
}

/** Read-only and bound to this computer. It never starts, stops or edits a run. */
export function dashboardServer(runsDir: string): Server {
  const load = cachedLoader(runsDir);
  const respond = (request: IncomingMessage, response: ServerResponse) => {
    if (request.method !== 'GET') return send(response, 405, 'text/plain', 'Read only');
    const { pathname } = new URL(request.url ?? '/', 'http://127.0.0.1');
    const found = assets.get(pathname);
    if (found) return send(response, 200, found.type, asset(found.file));
    if (pathname === '/api/runs') return send(response, 200, json, JSON.stringify(listRuns(runsDir)));
    const runId = pathname.startsWith('/api/runs/') ? pathname.slice('/api/runs/'.length) : '';
    if (!isRunId(runId) || !listRuns(runsDir).includes(runId)) return send(response, 404, 'text/plain', 'Not found');
    const { body, tag } = load(runId);
    if (request.headers['if-none-match'] === tag) return send(response, 304, json, '', tag);
    return send(response, 200, json, body, tag);
  };
  return createServer((request, response) => {
    try {
      respond(request, response);
    } catch (error) {
      send(response, 500, 'text/plain; charset=utf-8', error instanceof Error ? error.message : String(error));
    }
  });
}

/** One self-contained page that opens without a server. */
export function renderStandalone(run: DashboardRun): string {
  const script = scripts.map(file => asset(file).toString('utf8')
    .replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
  let styles = asset('styles.css').toString('utf8');
  for (const file of fonts) {
    styles = styles.replace('fonts/' + file, 'data:font/woff2;base64,' + asset('fonts/' + file).toString('base64'));
  }
  const data = JSON.stringify(run).replaceAll('<', '\\u003c');
  return asset('index.html').toString('utf8')
    .replace('<link rel="stylesheet" href="/styles.css">', () => `<style>${styles}</style>`)
    .replace('<script type="module" src="/app.js"></script>', () =>
      `<script type="application/json" id="run-data">${data}</script>\n<script type="module">${script}</script>`);
}

export function exportDashboard(runsDir: string, runId: string, output: string): void {
  atomicText(output, renderStandalone(loadRun(runsDir, runId)));
}
