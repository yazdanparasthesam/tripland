/** Verify that a freshly started Vite server serves its optimized browser dependencies. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Reserve an available port for the temporary development server. */
async function availablePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test('Vite serves optimized dependencies required by the development preview', { timeout: 30000 }, async () => {
  const port = await availablePort();
  const process = spawn(processExec(), [join(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let logs = '';
  process.stdout.on('data', (data) => { logs += data; });
  process.stderr.on('data', (data) => { logs += data; });
  try {
    const base = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { if ((await fetch(base)).ok) { ready = true; break; } } catch { /* Server is starting. */ }
      if (process.exitCode !== null) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(ready, `Vite did not start: ${logs}`);
    const main = await (await fetch(`${base}/src/main.jsx`)).text();
    const deps = [...main.matchAll(/["'](\/node_modules\/\.vite\/deps\/[^"']+)["']/g)].map((match) => match[1]);
    assert.ok(deps.some((dep) => dep.includes('react-multi-date-picker')), 'date picker is a browser dependency');
    for (const dep of deps) {
      const response = await fetch(base + dep);
      assert.equal(response.status, 200, `${dep} returned ${response.status}: ${logs}`);
    }
  } finally {
    process.kill('SIGTERM');
    await new Promise((resolve) => process.once('exit', resolve));
  }
});

/** Return the current Node executable for starting Vite. */
function processExec() { return globalThis.process.execPath; }
