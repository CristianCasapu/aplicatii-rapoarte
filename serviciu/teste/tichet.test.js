import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compune } from '../src/tichet.js';
import { valideaza } from '../src/validare.js';
import { raport, eroare } from './ajutor.js';
const tichet = (r) => compune(valideaza(r).raport);

test('etichetele spun aplicația și tipul', () =>
  assert.deepEqual(tichet(raport()).labels, ['app:cabluri', 'tip:problema']));
test('titlul are numele aplicației și începutul mesajului', () =>
  assert.equal(tichet(raport({ mesaj: 'Nu merge butonul\nde salvare' })).title, 'Calculator Cabluri: Nu merge butonul de salvare'));
test('titlul lung se taie la un cuvânt', () => {
  const t = tichet(raport({ mesaj: 'cuvânt '.repeat(60) })).title;
  assert.ok(t.length <= 100, String(t.length));
  assert.ok(t.endsWith('cuvânt…'), t);
});
test('titlul nu are mențiuni, trimiteri sau linkuri', () => {
  const t = tichet(raport({ mesaj: '@cineva vezi #12 și https://rau.example/x `cod`' })).title;
  assert.doesNotMatch(t, /[@#`]|https?:/);
});
test('textul nu poate ieși din blocul de cod', () => {
  const { body } = tichet(raport({ mesaj: 'înainte\n```\n~~~~~\n@cineva # titlu\n~~~~~~~~\nmai mult' }));
  const garduri = body.split('\n').filter((l) => /^~{3,}/.test(l));
  const gard = garduri[0].match(/^~+/)[0];
  const maiLungi = garduri.filter((l) => l.match(/^~+/)[0].length >= gard.length);
  assert.equal(maiLungi.length, 2, body);
  assert.ok(body.indexOf('@cineva') > body.indexOf(gard) && body.indexOf('@cineva') < body.lastIndexOf(gard));
});
test('datele personale nu ajung nici în titlu, nici în text', () => {
  const t = tichet(raport({ mesaj: 'Sunt ion@exemplu.ro, 0712345678, ajutor' }));
  assert.doesNotMatch(t.title + t.body, /ion@|0712345678/);
  assert.match(t.body, /\[eliminat\]/);
});
test('rândurile foarte lungi se rup, fără să se piardă text', () => {
  const m = 'unu doi trei patru '.repeat(30).trim();
  const linii = tichet(raport({ mesaj: m })).body.split('\n');
  assert.ok(Math.max(...linii.map((l) => l.length)) <= 160);
  assert.ok(linii.join(' ').includes(m));
});
test('raportul de eroare are tipul erorii în titlu', () => {
  const t = tichet(eroare());
  assert.equal(t.title, 'Calculator Cabluri: eroare StateError');
  assert.deepEqual(t.labels, ['app:cabluri', 'tip:eroare']);
});
test('tichetul spune versiunea, modelul și Android', () => {
  const { body } = tichet(raport());
  for (const x of ['1.0.1 (2)', 'Pixel 9', 'Android 16']) assert.ok(body.includes(x), x);
});
test('nota de sub raport spune corect cine a scris textul', () => {
  assert.match(compune(raport()).body, /scris de un utilizator/);
  assert.doesNotMatch(compune(eroare()).body, /scris de un utilizator/);
  assert.match(compune(eroare()).body, /generat automat/);
});
