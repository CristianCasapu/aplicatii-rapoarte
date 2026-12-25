import { APLICATII } from './aplicatii.js';
import { curataTehnic } from './filtru.js';

export const TIPURI = ['problema', 'idee', 'intrebare', 'altceva', 'eroare'];
const potrivit = (tipar) => (v) => typeof v === 'string' && tipar.test(v);
const lungime = (min, max) => (v) => typeof v === 'string' && v.trim().length >= min && v.length <= max;

const CAMPURI = {
  id: potrivit(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  aplicatie: (v) => typeof v === 'string' && Object.hasOwn(APLICATII, v),
  tip: (v) => TIPURI.includes(v),
  mesaj: lungime(10, 4000),
  tehnic: (v) => lungime(1, 8000)(v) && curataTehnic(v) !== '',
  amprenta: potrivit(/^[0-9a-f]{64}$/i),
  versiune: potrivit(/^[\w.+-]{1,32}$/),
  cod_versiune: (v) => /^\d{1,10}$/.test(String(v)),
  android: potrivit(/^[\w. ()-]{1,30}$/),
  model: potrivit(/^[\p{L}\p{N} ._()+/-]{1,60}$/u),
  limba: potrivit(/^[a-z]{2,3}(?:[-_][a-z0-9]{2,8}){0,3}$/i),
  canal: potrivit(/^[a-z0-9-]{2,20}$/),
};

/** Întoarce `{ raport }` sau `{ erori: [numele câmpurilor greșite] }`. Un câmp necunoscut e greșeală. */
export function valideaza(corp) {
  if (typeof corp !== 'object' || corp === null || Array.isArray(corp)) return { erori: ['corp'] };
  const automat = corp.tip === 'eroare';
  const interzise = automat ? ['mesaj'] : ['tehnic', 'amprenta'];
  const optionale = corp.canal === 'web' ? ['versiune', 'cod_versiune', 'android', 'model'] : [];

  const erori = Object.keys(corp).filter((c) => !Object.hasOwn(CAMPURI, c) || interzise.includes(c));
  for (const [camp, bun] of Object.entries(CAMPURI)) {
    if (interzise.includes(camp)) continue;
    if (corp[camp] === undefined ? !optionale.includes(camp) : !bun(corp[camp])) erori.push(camp);
  }
  if (erori.length) return { erori };
  const raport = { ...corp, id: corp.id.toLowerCase() };
  if (corp.cod_versiune !== undefined) raport.cod_versiune = Number(corp.cod_versiune);
  if (corp.amprenta) raport.amprenta = corp.amprenta.toLowerCase();
  return { raport };
}
