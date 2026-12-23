import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { loadRun } from './model.js';
import { renderHome, renderStandalone } from './server.js';

const runsDir = resolve('runs');
const output = resolve('dist/dashboard-site');
// Render before replacing the output so missing evidence fails the build clearly.
const overnight = loadRun(runsDir, 'nightshift-2026-12-22', { evidenceOnly: true });
const recovery = loadRun(runsDir, 'recovery-rehearsal', { evidenceOnly: true });
const best = loadRun(runsDir, 'best-live-20261223-162100', { evidenceOnly: true });
const pages = [
  ['index.html', renderHome(overnight)],
  ['overnight.html', renderStandalone(overnight)],
  ['recovery.html', renderStandalone(recovery)],
  ['best.html', renderStandalone(best)],
];
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
for (const [file, html] of pages) writeFileSync(join(output, file), html);
copyFileSync(resolve('src/dashboard/web/evidence.html'), join(output, 'evidence.html'));
console.log(`Built the homepage and three dashboards in ${output}`);
