import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raspunde } from '../src/http.js';
import { raport } from './ajutor.js';

function mediu(rezultat = { stare: 201, numar: 7, adresa: 'https://github.com/x/y/issues/7' }) {
  const primite = [];
  return { primite, env: { primeste: async (r, ip) => { primite.push([r, ip]); return rezultat; } } };
}
const cere = (corp, { metoda = 'POST', cale = '/v1/rapoarte', tip = 'application/json; charset=utf-8', ...antete } = {}) =>
  new Request(`https://raport.exemplu.ro${cale}`, {
    method: metoda, headers: { ...(tip && { 'content-type': tip }), 'cf-connecting-ip': '192.0.2.1', ...antete },
    ...(metoda === 'POST' && { body: typeof corp === 'string' ? corp : JSON.stringify(corp) }),
  });

test('un raport bun întoarce 201 cu numărul și adresa', async () => {
  const { env, primite } = mediu();
  const r = await raspunde(cere(raport()), env);
  assert.equal(r.status, 201);
  assert.deepEqual(await r.json(), { numar: 7, adresa: 'https://github.com/x/y/issues/7' });
  assert.equal(primite[0][1], '192.0.2.1');
});
test('un raport greșit întoarce 400 și numele câmpurilor, fără valorile lor', async () => {
  const { env, primite } = mediu();
  const r = await raspunde(cere(raport({ tip: 'valoare-ciudata' })), env);
  assert.equal(r.status, 400);
  const text = await r.text();
  assert.match(text, /"tip"/); assert.doesNotMatch(text, /valoare-ciudata/);
  assert.equal(primite.length, 0);
});
test('JSON stricat întoarce 400', async () => assert.equal((await raspunde(cere('{'), mediu().env)).status, 400));
test('alt tip de conținut întoarce 415', async () => assert.equal((await raspunde(cere(raport(), { tip: 'text/plain' }), mediu().env)).status, 415));
test('un corp prea mare întoarce 413, chiar fără Content-Length', async () => {
  const mare = JSON.stringify(raport({ mesaj: 'a'.repeat(70_000) }));
  const flux = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(mare)); c.close(); } });
  const r = new Request('https://x.ro/v1/rapoarte', { method: 'POST', body: flux, duplex: 'half', headers: { 'content-type': 'application/json' } });
  assert.equal((await raspunde(r, mediu().env)).status, 413);
});
test('prea multe rapoarte: 429 cu Retry-After', async () => {
  const r = await raspunde(cere(raport()), mediu({ stare: 429 }).env);
  assert.equal(r.status, 429); assert.ok(Number(r.headers.get('retry-after')) > 0);
});
test('GitHub indisponibil: 503', async () => assert.equal((await raspunde(cere(raport()), mediu({ stare: 503 }).env)).status, 503));
test('o eroare neașteptată întoarce 503, fără detalii', async () => {
  const r = await raspunde(cere(raport()), { primeste: async () => { throw new Error('secret intern'); } });
  assert.equal(r.status, 503); assert.doesNotMatch(await r.text(), /secret intern/);
});
test('serviciul oprit răspunde 503 și nu primește nimic', async () => {
  const { env, primite } = mediu();
  assert.equal((await raspunde(cere(raport()), { ...env, oprit: true })).status, 503);
  assert.equal(primite.length, 0);
});
test('GET pe adresa de rapoarte întoarce 405', async () => assert.equal((await raspunde(cere(null, { metoda: 'GET' }), mediu().env)).status, 405));
test('starea serviciului', async () => assert.equal((await raspunde(cere(null, { metoda: 'GET', cale: '/v1/stare' }), mediu().env)).status, 200));
test('o cale necunoscută întoarce 404', async () => assert.equal((await raspunde(cere(null, { metoda: 'GET', cale: '/altceva' }), mediu().env)).status, 404));
test('o pagină de pe alt site nu poate trimite în numele vizitatorului', async () => {
  const { env, primite } = mediu();
  assert.equal((await raspunde(cere(raport(), { origin: 'https://alt.exemplu' }), env)).status, 403);
  assert.equal(primite.length, 0);
});
test('formularul web are politică strictă și nu poate fi pus în alt site', async () => {
  const r = await raspunde(cere(null, { metoda: 'GET', cale: '/' }), mediu().env);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /default-src 'none'.*frame-ancestors 'none'/);
  assert.match(await r.text(), /public/);
});
test('prin http simplu, paginile trec pe https, iar rapoartele sunt refuzate', async () => {
  const { env, primite } = mediu();
  const pagina = await raspunde(new Request('http://raport.exemplu.ro/?app=craciun'), env);
  assert.equal(pagina.status, 301);
  assert.equal(pagina.headers.get('location'), 'https://raport.exemplu.ro/?app=craciun');
  const r = await raspunde(new Request('http://raport.exemplu.ro/v1/rapoarte', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(raport()) }), env);
  assert.equal(r.status, 403);
  assert.equal(primite.length, 0);
});
