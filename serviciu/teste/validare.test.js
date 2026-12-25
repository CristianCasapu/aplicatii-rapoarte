import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valideaza } from '../src/validare.js';
import { raport, eroare } from './ajutor.js';

const respinge = (r, camp) => {
  const v = valideaza(r);
  assert.equal(v.raport, undefined);
  assert.ok(v.erori.includes(camp), `aștept „${camp}” în ${JSON.stringify(v.erori)}`);
};

test('un raport corect trece', () => assert.equal(valideaza(raport()).raport.mesaj, raport().mesaj));
test('cod_versiune se acceptă și ca număr', () => assert.equal(valideaza(raport({ cod_versiune: 2 })).raport.cod_versiune, 2));
test('cod_versiune text devine număr', () => assert.equal(valideaza(raport({ cod_versiune: '12' })).raport.cod_versiune, 12));
test('aplicație necunoscută', () => respinge(raport({ aplicatie: 'com.altcineva' }), 'aplicatie'));
test('numele moștenite de obiecte nu sunt aplicații', () => respinge(raport({ aplicatie: 'constructor' }), 'aplicatie'));
test('tip necunoscut', () => respinge(raport({ tip: 'reclama' }), 'tip'));
test('mesaj prea scurt', () => respinge(raport({ mesaj: '   scurt   ' }), 'mesaj'));
test('mesaj prea lung', () => respinge(raport({ mesaj: 'a'.repeat(4001) }), 'mesaj'));
test('id care nu e UUID', () => respinge(raport({ id: '123' }), 'id'));
test('un câmp în plus, ca e-mailul, e refuzat', () => respinge(raport({ email: 'a@b.ro' }), 'email'));
test('corp care nu e obiect', () => {
  for (const x of [null, [], 'text', 5]) assert.ok(valideaza(x).erori.length > 0);
});
test('text pe mai multe rânduri în câmpul model e refuzat', () => respinge(raport({ model: 'Pixel\n# titlu' }), 'model'));
test('un raport de eroare corect trece', () => assert.match(valideaza(eroare()).raport.tehnic, /^StateError/));
test('un raport de eroare cere amprenta', () => { const e = eroare(); delete e.amprenta; respinge(e, 'amprenta'); });
test('un raport de eroare fără cadre e refuzat', () => respinge(eroare({ tehnic: 'Ion Pop, strada Lungă' }), 'tehnic'));
test('mesajul scris nu se acceptă la un raport de eroare', () => respinge(eroare({ mesaj: 'un mesaj destul de lung' }), 'mesaj'));
test('tehnic nu se acceptă la un raport scris de om', () => respinge(raport({ tehnic: 'StateError' }), 'tehnic'));
test('din pagina web, modelul și versiunile pot lipsi', () => {
  const r = raport({ canal: 'web' });
  for (const c of ['model', 'android', 'versiune', 'cod_versiune']) delete r[c];
  assert.equal(valideaza(r).erori, undefined);
});
test('din aplicație, modelul nu poate lipsi', () => { const r = raport(); delete r.model; respinge(r, 'model'); });
