import { DatabaseSync } from 'node:sqlite';

export const raport = (peste = {}) => ({
  id: crypto.randomUUID(), aplicatie: 'ro.cristiancasapu.cabluri', tip: 'problema',
  mesaj: 'Butonul de salvare nu răspunde.', versiune: '1.0.1', cod_versiune: '2',
  android: '16', model: 'Pixel 9', limba: 'ro', canal: 'play', ...peste,
});
export const eroare = (peste = {}) => {
  const r = raport({ tip: 'eroare', tehnic: 'StateError: date secrete\n#0      A.b (package:cabluri/a.dart:1:2)', amprenta: 'a'.repeat(64), ...peste });
  if (!('mesaj' in peste)) delete r.mesaj;
  return r;
};

/** Aceeași formă ca `ctx.storage.sql` din Cloudflare, peste SQLite-ul din Node. */
export function sqlDeProba() {
  const db = new DatabaseSync(':memory:');
  return {
    exec(cerere, ...valori) {
      if (!valori.length && cerere.includes(';')) { db.exec(cerere); return { toArray: () => [] }; }
      const randuri = db.prepare(cerere).all(...valori);
      return { toArray: () => randuri };
    },
  };
}

/** Un GitHub fals, cu stare, ca testele să verifice ce s-a creat acolo. */
export function githubDeProba() {
  const g = {
    tichete: [], comentarii: [], pica: false,
    async creeaza(t) {
      if (g.pica) throw new Error('GitHub 500');
      await new Promise((r) => setTimeout(r, 5));
      g.tichete.push({ ...t, stare: 'open' });
      return { numar: g.tichete.length, adresa: `https://github.com/x/y/issues/${g.tichete.length}` };
    },
    async deschis(n) { if (g.pica) throw new Error('GitHub 500'); return g.tichete[n - 1].stare === 'open'; },
    async comenteaza(n, text) { if (g.pica) throw new Error('GitHub 500'); g.comentarii.push([n, text]); },
  };
  return g;
}
