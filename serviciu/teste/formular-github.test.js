import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APLICATII } from '../src/aplicatii.js';

test('formularul de pe GitHub are exact aplicațiile serviciului', () => {
  const yml = readFileSync(new URL('../../.github/ISSUE_TEMPLATE/raport.yml', import.meta.url), 'utf8');
  const lista = yml.split('id: aplicatie')[1].split('validations:')[0];
  const optiuni = [...lista.matchAll(/^ +- (.+)$/gm)].map((m) => m[1].trim());
  assert.equal(optiuni.pop(), 'Altă aplicație / Other');
  assert.deepEqual(optiuni.sort(), Object.values(APLICATII).map((a) => a.nume).sort());
});
