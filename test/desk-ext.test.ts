import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Workspace, defaultConfig } from '../src/core/workspace.js';
import { deskHandler } from '../src/desk/server.js';

test('desk: the paid edition can add a page and API routes, behind the same POST protections', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-desk-'));
  const ws = new Workspace(dir, defaultConfig('Acme', 'priya'));
  ws.saveConfig();
  let posted: unknown;
  const server = http.createServer(deskHandler(ws, { ext: {
    pages: [{ key: 'library', label: 'Review', source: 'export function render(){}', count: () => 3 }],
    routes: [
      { method: 'GET', path: /^\/library\/queue$/, handler: () => ({ items: [1] }) },
      { method: 'POST', path: /^\/library\/decide$/, handler: (_m, body, user) => { posted = { body, user }; return { ok: true }; } },
    ],
  } }));
  await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()));
  const base = `http://localhost:${(server.address() as any).port}`;
  try {
    const st = await (await fetch(`${base}/api/state`)).json();
    assert.deepEqual(st.pages, [{ key: 'library', label: 'Review', count: 3 }]);
    assert.equal(await (await fetch(`${base}/ext/library.js`)).text(), 'export function render(){}');
    assert.equal((await fetch(`${base}/ext/other.js`)).status, 404);
    assert.deepEqual(await (await fetch(`${base}/api/ext/library/queue`)).json(), { items: [1] });
    assert.equal((await fetch(`${base}/api/ext/library/decide`, { method: 'POST', body: '{}' })).status, 403);
    const ok = await fetch(`${base}/api/ext/library/decide`, { method: 'POST', headers: { 'X-Skill-Monster': '1', 'Content-Type': 'application/json' }, body: '{"skill":"x"}' });
    assert.equal(ok.status, 200);
    assert.deepEqual(posted, { body: { skill: 'x' }, user: 'priya' });
  } finally { server.close(); }
});
