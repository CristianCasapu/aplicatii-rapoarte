import { compune, versiuneText } from './tichet.js';

export const LIMITE = { peAdresaPeOra: 10, pePeZi: 200, eroriPeZi: 50 };
const ORA = 3600_000;
const ZI = 24 * ORA;
const PASTRARE = 30 * ZI;

/**
 * Ține minte ce rapoarte au devenit tichete, ca să nu apară de două ori, și numără trimiterile.
 * Nu păstrează textul rapoartelor și nici adresa IP: doar o amprentă a ei, cu o cheie schimbată zilnic.
 */
export class Registru {
  #sql; #github; #acum; #incuietori = new Map();

  constructor(sql, github, acum = Date.now) {
    this.#sql = sql; this.#github = github; this.#acum = acum;
    sql.exec(`CREATE TABLE IF NOT EXISTS trimise (id TEXT PRIMARY KEY, numar INTEGER NOT NULL, adresa TEXT NOT NULL, creat INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS erori (cheie TEXT PRIMARY KEY, numar INTEGER NOT NULL, adresa TEXT NOT NULL, cod INTEGER NOT NULL, aparitii INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS contor (cheie TEXT PRIMARY KEY, valoare INTEGER NOT NULL, expira INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sare (zi INTEGER PRIMARY KEY, valoare TEXT NOT NULL);`);
  }

  #unul(cerere, ...valori) { return this.#sql.exec(cerere, ...valori).toArray()[0]; }

  /** Rulează pe rând operațiile cu aceeași cheie. */
  async #peRand(cheie, f) {
    const inainte = this.#incuietori.get(cheie) ?? Promise.resolve();
    const acum = inainte.then(f, f);
    this.#incuietori.set(cheie, acum);
    try { return await acum; } finally { if (this.#incuietori.get(cheie) === acum) this.#incuietori.delete(cheie); }
  }

  async #adresaAscunsa(ip) {
    const zi = Math.floor(this.#acum() / ZI);
    this.#sql.exec('INSERT OR IGNORE INTO sare (zi, valoare) VALUES (?, ?)', zi, crypto.randomUUID() + crypto.randomUUID());
    const { valoare } = this.#unul('SELECT valoare FROM sare WHERE zi = ?', zi);
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${valoare}|${ip}`));
    return [...new Uint8Array(h).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /** Rezervă un loc înainte de orice așteptare, ca cererile paralele să nu treacă peste limită. */
  #rezerva(cheie, limita, durata) {
    const c = `${cheie}|${Math.floor(this.#acum() / durata)}`;
    const folosit = this.#unul('SELECT valoare FROM contor WHERE cheie = ?', c)?.valoare ?? 0;
    if (folosit >= limita) return null;
    this.#sql.exec('INSERT INTO contor (cheie, valoare, expira) VALUES (?, 1, ?) ON CONFLICT (cheie) DO UPDATE SET valoare = valoare + 1', c, this.#acum() + 2 * durata);
    return () => this.#sql.exec('UPDATE contor SET valoare = valoare - 1 WHERE cheie = ?', c);
  }

  async primeste(raport, ip) {
    const ascunsa = await this.#adresaAscunsa(ip);
    return this.#peRand(`id|${raport.id}`, async () => {
      const deja = this.#unul('SELECT numar, adresa FROM trimise WHERE id = ?', raport.id);
      if (deja) return { stare: 201, numar: deja.numar, adresa: deja.adresa };

      const elibereaza = this.#rezerva(`ip|${ascunsa}`, LIMITE.peAdresaPeOra, ORA);
      if (!elibereaza) return { stare: 429 };
      let rezultat;
      try {
        rezultat = raport.tip === 'eroare'
          ? await this.#peRand(`eroare|${raport.aplicatie}|${raport.amprenta}`, () => this.#eroare(raport))
          : await this.#tichetNou(raport, 'oameni', LIMITE.pePeZi);
      } catch (e) {
        console.error('Raportul nu a ajuns în GitHub:', e.message);
        rezultat = { stare: 503 };
      }
      if (rezultat.stare !== 201) { elibereaza(); return rezultat; }
      this.#sql.exec('INSERT OR REPLACE INTO trimise (id, numar, adresa, creat) VALUES (?, ?, ?, ?)', raport.id, rezultat.numar, rezultat.adresa, this.#acum());
      return rezultat;
    });
  }

  async #tichetNou(raport, fel, limita, completare = '') {
    const elibereaza = this.#rezerva(`zi|${fel}`, limita, ZI);
    if (!elibereaza) return { stare: 429 };
    try {
      const tichet = compune(raport);
      const { numar, adresa } = await this.#github.creeaza({ ...tichet, body: tichet.body + completare });
      return { stare: 201, numar, adresa };
    } catch (e) { elibereaza(); throw e; }
  }

  async #eroare(raport) {
    const cheie = `${raport.aplicatie}|${raport.amprenta}`;
    const cod = raport.cod_versiune ?? 0;
    const stiuta = this.#unul('SELECT numar, adresa, cod FROM erori WHERE cheie = ?', cheie);
    let rezultat = stiuta && { stare: 201, numar: stiuta.numar, adresa: stiuta.adresa };

    if (stiuta && cod > stiuta.cod) {
      if (await this.#github.deschis(stiuta.numar)) {
        await this.#github.comenteaza(stiuta.numar, `Apare și în versiunea ${versiuneText(raport)}, pe Android ${raport.android}.`);
      } else {
        rezultat = await this.#tichetNou(raport, 'erori', LIMITE.eroriPeZi, `\n\nAceeași eroare a mai fost raportată în #${stiuta.numar}, care e închis.`);
      }
    } else if (!stiuta) {
      rezultat = await this.#tichetNou(raport, 'erori', LIMITE.eroriPeZi);
    }
    if (rezultat.stare !== 201) return rezultat;
    this.#sql.exec(`INSERT INTO erori (cheie, numar, adresa, cod, aparitii) VALUES (?, ?, ?, ?, 1)
      ON CONFLICT (cheie) DO UPDATE SET numar = excluded.numar, adresa = excluded.adresa, cod = MAX(cod, excluded.cod), aparitii = aparitii + 1`,
    cheie, rezultat.numar, rezultat.adresa, cod);
    return rezultat;
  }

  curata() {
    this.#sql.exec('DELETE FROM trimise WHERE creat < ?', this.#acum() - PASTRARE);
    this.#sql.exec('DELETE FROM contor WHERE expira < ?', this.#acum());
    this.#sql.exec('DELETE FROM sare WHERE zi < ?', Math.floor(this.#acum() / ZI) - 1);
  }

  continut() {
    return Object.fromEntries(['trimise', 'erori', 'contor', 'sare'].map((t) => [t, this.#sql.exec(`SELECT * FROM ${t}`).toArray()]));
  }
}
