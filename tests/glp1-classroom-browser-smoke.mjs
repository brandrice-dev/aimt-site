// Dependency-free, localhost-only Chromium regression check, matching the
// existing Accelerator CI harness. No registration, email or live API calls.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const port = 8772;
const origin = `http://127.0.0.1:${port}`;
const artifacts = resolve('artifacts/glp1-classroom-preview');
mkdirSync(artifacts, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: process.cwd(), stdio: 'ignore' });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const failures = [];
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { if ((await fetch(`${origin}/glp1-hair-shift.html`)).ok) { ready = true; break; } } catch {}
    await pause(100);
  }
  assert.ok(ready, 'Local classroom server did not start');
  for (const [width, height] of [[320, 844], [390, 844], [768, 1024], [1200, 900], [1200, 650]]) {
    const label = `${width}x${height}`;
    const profile = mkdtempSync(join(tmpdir(), 'aimt-glp-smoke-'));
    const screenshot = width === 390 || (width === 1200 && height === 900);
    try {
      const flags = [
        '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
        '--disable-background-networking', '--no-first-run', '--disable-features=Translate,MediaRouter',
        '--force-device-scale-factor=1', `--user-data-dir=${profile}`,
        `--window-size=${width},${height + 87}`, '--virtual-time-budget=10000', '--dump-dom',
      ];
      if (screenshot) flags.push(`--screenshot=${join(artifacts, `${label}.png`)}`);
      flags.push(`${origin}/tests/glp1-classroom-browser-smoke.html?width=${width}&height=${height}`);
      const output = execFileSync(process.env.CHROME_BIN || 'google-chrome', flags, {
        encoding: 'utf8', timeout: 45000, maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
      });
      const status = output.match(/<html[^>]*data-smoke="(PASS|FAIL)"/i)?.[1] || 'TIMEOUT';
      const report = output.match(/<pre\b[^>]*id="report"[^>]*>([\s\S]*?)<\/pre>/i)?.[1]
        ?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') || 'No browser results';
      writeFileSync(join(artifacts, `${label}.txt`), report);
      console.log(`GLP CLASSROOM ${label}: ${status}`);
      if (status !== 'PASS') { failures.push(label); console.error(report.slice(0, 16000)); }
    } catch (error) {
      failures.push(label);
      writeFileSync(join(artifacts, `${label}.txt`), String(error));
      console.error(`GLP CLASSROOM ${label}: ${error.message}`);
    } finally {
      rmSync(profile, { recursive: true, force: true });
    }
  }
  assert.deepEqual(failures, [], 'One or more GLP classroom browser cases failed');
  console.log('Five viewport cases passed. Print checks exercise the actual stylesheet cascade, not the native print dialog.');
} finally {
  server.kill('SIGTERM');
}
