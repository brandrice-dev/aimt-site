// Real localhost browser checks; no account creation, email or live sessions.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const port = 8774, origin = `http://127.0.0.1:${port}`;
const artifacts = resolve('artifacts/free-learning-preview');
mkdirSync(artifacts, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: process.cwd(), stdio: 'ignore' });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const failures = [];
const cases = [
  [320, 844], [390, 844], [768, 1024], [1200, 900],
  [390, 1500, 'account'], [1200, 1000, 'account'],
  [390, 844, 'invitation'], [1200, 900, 'invitation'],
  [390, 870, 'enrolled'], [1200, 620, 'enrolled'],
  [320, 844, 'resources'], [390, 2100, 'resources'], [768, 1024, 'resources'], [1200, 910, 'resources']
];
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { if ((await fetch(`${origin}/my-aimt.html`)).ok) { ready = true; break; } } catch {}
    await pause(100);
  }
  assert.ok(ready, 'Local free-learning server did not start');
  for (const [width, height, capture] of cases) {
    const label = `${width}x${height}${capture ? '-' + capture : ''}`, profile = mkdtempSync(join(tmpdir(), 'aimt-free-home-smoke-'));
    try {
      const flags = ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
        '--disable-background-networking', '--no-first-run', '--disable-features=Translate,MediaRouter',
        '--host-resolver-rules=MAP *.supabase.co ~NOTFOUND, MAP api.resend.com ~NOTFOUND',
        '--force-device-scale-factor=1', `--user-data-dir=${profile}`, `--window-size=${width},${height + 87}`,
        '--virtual-time-budget=15000', '--dump-dom'];
      if (width === 390 || width === 1200) flags.push(`--screenshot=${join(artifacts, `${label}.png`)}`);
      flags.push(`${origin}/tests/free-learning-browser-smoke.html?width=${width}&height=${height}${capture ? '&capture=' + capture : ''}`);
      const output = execFileSync(process.env.CHROME_BIN || 'google-chrome', flags,
        { encoding: 'utf8', timeout: 45000, maxBuffer: 6 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
      const status = output.match(/<html[^>]*data-smoke="(PASS|FAIL)"/i)?.[1] || 'TIMEOUT';
      const report = output.match(/<pre\b[^>]*id="report"[^>]*>([\s\S]*?)<\/pre>/i)?.[1]
        ?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') || 'No browser results';
      writeFileSync(join(artifacts, `${label}.txt`), report);
      console.log(`FREE LEARNING ${label}: ${status}`);
      if (status !== 'PASS') { failures.push(label); console.error(report.slice(0, 12000)); }
    } catch (error) {
      failures.push(label); writeFileSync(join(artifacts, `${label}.txt`), String(error)); console.error(`FREE LEARNING ${label}: ${error.message}`);
    } finally { rmSync(profile, { recursive: true, force: true }); }
  }
  assert.deepEqual(failures, [], 'One or more free-learning browser cases failed');
  console.log('Shared free home, invitation spacing, account entry, public calculation, local Blueprint restoration and enrolled dashboard layouts passed.');
} finally { server.kill('SIGTERM'); }
