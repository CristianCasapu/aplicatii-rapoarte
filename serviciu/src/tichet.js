import { APLICATII } from './aplicatii.js';
import { curataTehnic, curataText } from './filtru.js';

const TIPURI = { problema: 'Problemă', idee: 'Idee', intrebare: 'Întrebare', altceva: 'Altceva', eroare: 'Eroare raportată automat' };
const LUNGIME_TITLU = 100;
const LUNGIME_RAND = 100;

export const versiuneText = (r) => (r.versiune ? `${r.versiune}${r.cod_versiune === undefined ? '' : ` (${r.cod_versiune})`}` : 'nespecificată');

function titluDin(text) {
  return text.replace(/https?:\/\/\S+/gi, '[link]').replace(/[@#`<>*_~\\]/g, '').replace(/\s+/g, ' ').trim();
}
function scurteaza(text, maxim) {
  if (text.length <= maxim) return text;
  const taiat = text.slice(0, maxim);
  return `${taiat.slice(0, Math.max(taiat.lastIndexOf(' '), maxim / 2)).trimEnd()}…`;
}
/** Un bloc de cod nu rupe rândurile, deci le rupem noi, la spații. */
function rupe(rand) {
  const bucati = [];
  while (rand.length > LUNGIME_RAND) {
    const spatiu = rand.lastIndexOf(' ', LUNGIME_RAND);
    const loc = spatiu > 0 ? spatiu : LUNGIME_RAND;
    bucati.push(rand.slice(0, loc));
    rand = rand.slice(spatiu > 0 ? loc + 1 : loc);
  }
  return [...bucati, rand];
}
/** Textul omului stă într-un bloc de cod, ca să nu devină mențiuni, linkuri sau titluri. */
function bloc(text, cuRupere) {
  const curat = text.replace(/[\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '');
  const continut = cuRupere ? curat.split('\n').flatMap(rupe).join('\n') : curat;
  const gard = '~'.repeat(Math.max(3, ...[...continut.matchAll(/~+/g)].map((m) => m[0].length + 1)));
  return `${gard}text\n${continut}\n${gard}`;
}

export function compune(r) {
  const app = APLICATII[r.aplicatie];
  const automat = r.tip === 'eroare';
  const text = automat ? curataTehnic(r.tehnic) : curataText(r.mesaj.replace(/\r\n?/g, '\n').trim());
  const titlu = automat ? `eroare ${text.split('\n')[0]}` : titluDin(text) || TIPURI[r.tip];
  const detalii = [
    `**${TIPURI[r.tip]}** din ${app.nume}`,
    `Versiunea ${versiuneText(r)}`,
    r.model && `${r.model}, Android ${r.android}`,
    `limba ${r.limba}`,
    `canal ${r.canal}`,
  ].filter(Boolean).join(' · ');
  return {
    title: scurteaza(`${app.nume}: ${titlu}`, LUNGIME_TITLU - 1),
    body: `${detalii}\n\n${bloc(text, !automat)}\n\n<sub>Trimis ${r.canal === 'web' ? 'din formularul web' : 'din aplicație'}, fără cont. ${automat ? 'Raport tehnic generat automat, fără mesajul erorii.' : 'Textul este scris de un utilizator; datele personale recunoscute au fost eliminate automat.'}</sub>`,
    labels: [`app:${app.eticheta}`, `tip:${r.tip}`],
  };
}
