import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { GitHub } from '../src/github.js';

async function cuServer(raspuns, f) {
  const cereri = [];
  const s = createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => {
    cereri.push({ metoda: q.method, cale: q.url, cheie: q.headers.authorization, corp: b && JSON.parse(b) });
    r.writeHead(raspuns.stare, { 'content-type': 'application/json' }); r.end(JSON.stringify(raspuns.corp)); }); });
  await new Promise((g) => s.listen(0, '127.0.0.1', g));
  try { await f(new GitHub({ api: `http://127.0.0.1:${s.address().port}`, repo: 'x/y', cheie: 'cheie-de-proba' }), cereri); } finally { s.close(); }
}
test('creează tichetul în repo, cu etichete', () => cuServer({ stare: 201, corp: { number: 5, html_url: 'https://github.com/x/y/issues/5' } }, async (g, c) => {
  assert.deepEqual(await g.creeaza({ title: 't', body: 'b', labels: ['app:cabluri'] }), { numar: 5, adresa: 'https://github.com/x/y/issues/5' });
  assert.deepEqual(c[0], { metoda: 'POST', cale: '/repos/x/y/issues', cheie: 'Bearer cheie-de-proba', corp: { title: 't', body: 'b', labels: ['app:cabluri'] } });
}));
test('spune dacă un tichet e deschis', () => cuServer({ stare: 200, corp: { state: 'closed' } }, async (g) => assert.equal(await g.deschis(5), false)));
test('adaugă un comentariu', () => cuServer({ stare: 201, corp: {} }, async (g, c) => {
  await g.comenteaza(5, 'salut'); assert.equal(c[0].cale, '/repos/x/y/issues/5/comments'); assert.deepEqual(c[0].corp, { body: 'salut' });
}));
test('un răspuns de eroare devine eroare, fără cheia în mesaj', () => cuServer({ stare: 401, corp: {} }, async (g) => {
  await assert.rejects(g.creeaza({}), (e) => /401/.test(e.message) && !/cheie-de-proba/.test(e.message));
}));
