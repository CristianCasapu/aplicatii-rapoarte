// Pornește serviciul în mediul local Cloudflare, cu un GitHub fals, și îl verifică prin HTTP.
// `node teste/cap-coada.js --tine` îl lasă pornit, pentru verificarea formularului în browser.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { raport, eroare } from './ajutor.js';

const PORT = await new Promise((g) => {
  const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => g(port)); });
});
const baza = `http://127.0.0.1:${PORT}`;
const tichete = []; let pica = false;
const github = createServer((q, r) => {
  let corp = '';
  q.on('data', (d) => (corp += d));
  q.on('end', () => {
    const spune = (stare, x) => { r.writeHead(stare, { 'content-type': 'application/json' }); r.end(JSON.stringify(x)); };
    if (pica) return spune(500, {});
    if (q.headers.authorization !== 'Bearer proba') return spune(401, {});
    if (q.method === 'POST' && q.url.endsWith('/issues')) {
      tichete.push(JSON.parse(corp));
      return spune(201, { number: tichete.length, html_url: `https://github.com/CristianCasapu/aplicatii-rapoarte/issues/${tichete.length}` });
    }
    return spune(200, { state: 'open' });
  });
});
await new Promise((g) => github.listen(0, '127.0.0.1', g));
const stare = mkdtempSync(join(tmpdir(), 'rapoarte-'));
const w = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', stare,
  '--var', `GITHUB_API:http://127.0.0.1:${github.address().port}`, '--var', 'GITHUB_TOKEN:proba', '--show-interactive-dev-session=false'],
{ env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
let jurnal = ''; w.stdout.on('data', (d) => (jurnal += d)); w.stderr.on('data', (d) => (jurnal += d));
const opreste = async () => {
  if (process.platform === 'win32') await new Promise((g) => spawn('taskkill', ['/pid', String(w.pid), '/t', '/f'], { stdio: 'ignore' }).on('close', g));
  else w.kill();
  github.close(); try { rmSync(stare, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
};
const trimite = (x) => fetch(`${baza}/v1/rapoarte`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(x) });

try {
  const pana = Date.now() + 90_000;
  for (;;) {
    try { if ((await fetch(`${baza}/v1/stare`)).ok) break; } catch {}
    if (Date.now() > pana || w.exitCode !== null) throw new Error(`Serviciul nu a pornit:\n${jurnal}`);
    await new Promise((g) => setTimeout(g, 500));
  }
  if (process.argv.includes('--tine')) {
    console.log(`PORNIT ${baza}`);
    setInterval(() => { while (tichete.length) console.log('TICHET', JSON.stringify(tichete.shift())); }, 500);
  } else {
    const unu = raport({ mesaj: 'Sunt ion@exemplu.ro și nu merge salvarea.' });
    const r1 = await trimite(unu);
    assert.equal(r1.status, 201, jurnal);
    assert.equal((await r1.json()).numar, 1);
    assert.doesNotMatch(JSON.stringify(tichete[0]), /ion@/);
    assert.equal((await (await trimite(unu)).json()).numar, 1);
    assert.equal(tichete.length, 1);
    assert.equal((await trimite(raport({ email: 'a@b.ro' }))).status, 400);
    pica = true; assert.equal((await trimite(raport())).status, 503); pica = false;
    const [a, b] = await Promise.all([trimite(eroare()), trimite(eroare())]);
    assert.deepEqual([a.status, b.status], [201, 201]);
    assert.equal(tichete.length, 2);
    assert.doesNotMatch(tichete[1].body, /date secrete/);
    const stari = [];
    for (let i = 0; i < 9; i++) stari.push((await trimite(raport())).status);
    assert.deepEqual([stari.filter((s) => s === 201).length, stari.at(-1)], [7, 429]);
    assert.match(await (await fetch(baza)).text(), /Raportează o problemă/);
    console.log('CAP-COADĂ: trecut'); await opreste(); process.exit(0);
  }
} catch (e) { console.error(e); await opreste(); process.exit(1); }
