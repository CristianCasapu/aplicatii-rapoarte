import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Registru, LIMITE } from '../src/registru.js';
import { valideaza } from '../src/validare.js';
import { raport, eroare, sqlDeProba, githubDeProba } from './ajutor.js';

const ZI = 86400_000;
function pregateste() {
  const github = githubDeProba();
  const ceas = { acum: Date.UTC(2026, 11, 25, 12) };
  const reg = new Registru(sqlDeProba(), github, () => ceas.acum);
  return { github, ceas, reg, trimite: (r, ip = '192.0.2.1') => reg.primeste(valideaza(r).raport, ip) };
}

test('un raport nou creează un tichet și întoarce numărul lui', async () => {
  const { trimite, github } = pregateste();
  assert.deepEqual(await trimite(raport()), { stare: 201, numar: 1, adresa: 'https://github.com/x/y/issues/1' });
  assert.equal(github.tichete.length, 1);
});
test('același id trimis din nou întoarce același tichet', async () => {
  const { trimite, github } = pregateste(); const r = raport();
  await trimite(r);
  assert.equal((await trimite(r)).numar, 1);
  assert.equal(github.tichete.length, 1);
});
test('același id trimis de două ori deodată creează un singur tichet', async () => {
  const { trimite, github } = pregateste(); const r = raport();
  const [a, b] = await Promise.all([trimite(r), trimite(r)]);
  assert.equal(a.numar, b.numar);
  assert.equal(github.tichete.length, 1);
});
test('când GitHub pică, omul poate reîncerca același raport', async () => {
  const { trimite, github } = pregateste(); const r = raport();
  github.pica = true;
  assert.equal((await trimite(r)).stare, 503);
  github.pica = false;
  assert.equal((await trimite(r)).stare, 201);
});
test('încercările nereușite nu consumă limita omului', async () => {
  const { trimite, github } = pregateste(); github.pica = true;
  for (let i = 0; i <= LIMITE.peAdresaPeOra; i++) await trimite(raport());
  github.pica = false;
  assert.equal((await trimite(raport())).stare, 201);
});
test('o adresă care trimite prea multe e oprită, celelalte nu', async () => {
  const { trimite } = pregateste();
  for (let i = 0; i < LIMITE.peAdresaPeOra; i++) assert.equal((await trimite(raport())).stare, 201);
  assert.equal((await trimite(raport())).stare, 429);
  assert.equal((await trimite(raport(), '192.0.2.2')).stare, 201);
});
test('după o oră, adresa poate trimite din nou', async () => {
  const { trimite, ceas } = pregateste();
  for (let i = 0; i <= LIMITE.peAdresaPeOra; i++) await trimite(raport());
  ceas.acum += 3600_000;
  assert.equal((await trimite(raport())).stare, 201);
});
test('cererile paralele nu depășesc limita', async () => {
  const { trimite, github } = pregateste();
  await Promise.all(Array.from({ length: LIMITE.peAdresaPeOra + 5 }, () => trimite(raport())));
  assert.equal(github.tichete.length, LIMITE.peAdresaPeOra);
});
test('limita zilnică oprește și rapoartele de la adrese diferite', async () => {
  const { trimite } = pregateste();
  for (let i = 0; i < LIMITE.pePeZi; i++) assert.equal((await trimite(raport(), `ip${i}`)).stare, 201);
  assert.equal((await trimite(raport(), 'altul')).stare, 429);
});
test('valul de erori automate nu blochează rapoartele scrise de oameni', async () => {
  const { trimite } = pregateste();
  for (let i = 0; i < LIMITE.eroriPeZi; i++) await trimite(eroare({ amprenta: i.toString(16).padStart(64, '0') }), `ip${i}`);
  assert.equal((await trimite(eroare({ amprenta: 'f'.repeat(64) }), 'nou')).stare, 429);
  assert.equal((await trimite(raport(), 'nou')).stare, 201);
});
test('aceeași eroare nu face un tichet nou', async () => {
  const { trimite, github } = pregateste();
  await trimite(eroare(), 'a');
  assert.equal((await trimite(eroare(), 'b')).numar, 1);
  assert.equal(github.tichete.length, 1);
  assert.equal(github.comentarii.length, 0);
});
test('aceeași eroare într-o versiune nouă adaugă un singur comentariu', async () => {
  const { trimite, github } = pregateste();
  await trimite(eroare(), 'a');
  await trimite(eroare({ versiune: '1.0.2', cod_versiune: 3 }), 'b');
  await trimite(eroare({ versiune: '1.0.2', cod_versiune: 3 }), 'c');
  assert.equal(github.comentarii.length, 1);
  assert.match(github.comentarii[0][1], /1\.0\.2 \(3\)/);
});
test('aceeași amprentă la altă aplicație e altă eroare', async () => {
  const { trimite, github } = pregateste();
  await trimite(eroare(), 'a'); await trimite(eroare({ aplicatie: 'ro.cristiancasapu.tablou' }), 'b');
  assert.equal(github.tichete.length, 2);
});
test('o eroare închisă care revine în versiunea veche nu redeschide nimic', async () => {
  const { trimite, github } = pregateste();
  await trimite(eroare(), 'a'); github.tichete[0].stare = 'closed';
  await trimite(eroare(), 'b');
  assert.equal(github.tichete.length, 1);
});
test('o eroare închisă care revine într-o versiune mai nouă face un tichet nou, cu trimitere', async () => {
  const { trimite, github } = pregateste();
  await trimite(eroare(), 'a'); github.tichete[0].stare = 'closed';
  assert.equal((await trimite(eroare({ versiune: '1.0.2', cod_versiune: 3 }), 'b')).numar, 2);
  assert.match(github.tichete[1].body, /#1\b/);
});
test('adresa IP nu se păstrează în clar', async () => {
  const { trimite, reg } = pregateste(); await trimite(raport(), '192.0.2.77');
  assert.doesNotMatch(JSON.stringify(reg.continut()), /192\.0\.2\.77/);
});
test('curățenia șterge urmele vechi și păstrează erorile cunoscute', async () => {
  const { trimite, reg, ceas } = pregateste();
  await trimite(raport()); await trimite(eroare(), 'b');
  ceas.acum += 31 * ZI; reg.curata();
  const c = reg.continut();
  assert.equal(c.trimise.length, 0); assert.equal(c.contor.length, 0); assert.equal(c.erori.length, 1);
});
test('aceeași eroare trimisă deodată de două dispozitive face un singur tichet', async () => {
  const { trimite, github } = pregateste();
  const [a, b] = await Promise.all([trimite(eroare(), 'a'), trimite(eroare(), 'b')]);
  assert.equal(github.tichete.length, 1);
  assert.equal(a.numar, b.numar);
});
test('o eroare cunoscută nu consumă limita zilnică de tichete', async () => {
  const { trimite } = pregateste();
  for (let i = 0; i < LIMITE.eroriPeZi + 5; i++) assert.equal((await trimite(eroare(), `ip${i}`)).stare, 201);
  assert.equal((await trimite(eroare({ amprenta: 'b'.repeat(64) }), 'nou')).stare, 201);
});
