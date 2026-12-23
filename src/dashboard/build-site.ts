import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { loadRun } from './model.js';
import { renderStandalone } from './server.js';

const runsDir = resolve('runs');
const output = resolve('dist/dashboard-site');
const pages = [
  { runId: 'nightshift-2026-12-22', file: 'overnight.html' },
  { runId: 'recovery-rehearsal', file: 'recovery.html' },
];

// Render before replacing the output so missing evidence fails the build clearly.
const rendered = pages.map(page => ({
  ...page,
  html: renderStandalone(loadRun(runsDir, page.runId, { evidenceOnly: true })),
}));
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
for (const page of rendered) writeFileSync(join(output, page.file), page.html);
writeFileSync(join(output, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Flaky Blinders dashboards</title>
<style>body{font-family:system-ui,sans-serif;background:#10191b;color:#f5eee0;max-width:48rem;margin:10vh auto;padding:0 1.5rem;line-height:1.6}a{color:#ffd98a}li{margin:1rem 0}</style>
</head><body><h1>Flaky Blinders dashboards</h1><p>Explore the recorded runs.</p><ul>
<li><a href="overnight.html">Six-hour overnight run</a></li>
<li><a href="recovery.html">Crash-recovery rehearsal</a></li>
</ul></body></html>\n`);
console.log(`Built ${rendered.length} dashboards in ${output}`);
