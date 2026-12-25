import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { curataText, curataTehnic } from '../src/filtru.js';

const { cazuri } = JSON.parse(readFileSync(new URL('./vectori-filtru.json', import.meta.url), 'utf8'));
for (const [intrare, asteptat] of cazuri) {
  test(`filtrul de text: ${intrare}`, () => assert.equal(curataText(intrare), asteptat));
}

test('raportul tehnic pierde mesajul erorii și păstrează tipul', () => {
  assert.equal(
    curataTehnic('FormatException: Client Ion Pop invalid\n#0      Motor.calc (package:app/motor.dart:12:3)'),
    'FormatException\n#0      Motor.calc (package:app/motor.dart:12:3)',
  );
});
test('raportul tehnic pierde mesajul din „Caused by” și rândurile lui următoare', () => {
  assert.equal(
    curataTehnic('java.lang.IllegalStateException: strada Lungă 5\nal doilea rând cu date\n\tat ro.app.A.b(A.kt:10)\nCaused by: java.io.IOException: Ion\n\t... 5 more'),
    'java.lang.IllegalStateException\n\tat ro.app.A.b(A.kt:10)\nCaused by: java.io.IOException\n\t... 5 more',
  );
});
test('un cadru nativ își păstrează adresele', () => {
  const t = '_TypeError\n    #00 abs 000000712345678a virt 0000000000123456 _kDartIsolateSnapshotInstructions+0x1234';
  assert.equal(curataTehnic(t), t);
});
test('textul liber fără niciun cadru nu trece ca raport tehnic', () => {
  assert.equal(curataTehnic('Domnul Ion Pop locuiește aici\nși are telefon'), '');
});
test('un rând care doar începe cu „at” nu trece drept cadru', () => {
  assert.equal(curataTehnic('StateError\nat Ion Pop acasă, strada Lungă'), 'StateError');
});
test('un rând dintr-un singur cuvânt, după tipul erorii, nu trece', () => {
  assert.equal(curataTehnic('StateError: client\nPopescu\nAdresa: Lungă 5'), 'StateError');
});
test('orice grupare obișnuită a unui telefon e scoasă, iar textul care urmează rămâne', () => {
  const grupari = [[4, 3, 3], [4, 2, 2, 2], [3, 3, 2, 2], [3, 2, 3, 2], [3, 2, 2, 3], [4, 6], [3, 7], [10]];
  for (const numar of ['0712345678', '0251123456', '0213456789', '0368123456'])
    for (const grupare of grupari)
      for (const separator of [' ', '.', '-', '/', '  '])
        for (const dupa of ['', ' 10 prize', '. 25 de prize', ' 25.12.2026', ', 3 buc', '\n2 cabluri', ' 0,5 m']) {
          let i = 0;
          const scris = grupare.map((n) => numar.slice(i, (i += n))).join(separator);
          assert.equal(curataText(scris + dupa), `[eliminat]${dupa}`);
        }
});
