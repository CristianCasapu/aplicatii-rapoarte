import { valideaza } from './validare.js';
import { PAGINA, SCRIPT, STIL } from './pagina.js';

const CORP_MAXIM = 64 * 1024;
const COMUNE = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'strict-transport-security': 'max-age=31536000' };
const json = (stare, corp, antete) => Response.json(corp, { status: stare, headers: { ...COMUNE, 'cache-control': 'no-store', ...antete } });
const fisier = (text, tip) => new Response(text, { headers: { ...COMUNE, 'content-type': `${tip}; charset=utf-8`, 'cache-control': 'public, max-age=300',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'" } });

const FISIERE = {
  '/': () => fisier(PAGINA, 'text/html'),
  '/formular.js': () => fisier(SCRIPT, 'text/javascript'),
  '/formular.css': () => fisier(STIL, 'text/css'),
  '/v1/stare': () => json(200, { stare: 'ok' }),
};

/** Citește corpul și se oprește când trece de limită, orice ar spune Content-Length. */
async function citeste(cerere) {
  if (!cerere.body) return '';
  const cititor = cerere.body.getReader();
  const bucati = []; let marime = 0;
  for (;;) {
    const { done, value } = await cititor.read();
    if (done) break;
    marime += value.length;
    if (marime > CORP_MAXIM) { await cititor.cancel(); return null; }
    bucati.push(value);
  }
  const tot = new Uint8Array(marime); let loc = 0;
  for (const b of bucati) { tot.set(b, loc); loc += b.length; }
  return new TextDecoder().decode(tot);
}

export async function raspunde(cerere, { primeste, oprit = false, local = false }) {
  const adresa = new URL(cerere.url);
  const { pathname, origin } = adresa;
  if (adresa.protocol === 'http:' && !local) {
    if (cerere.method === 'POST') return json(403, { eroare: 'https' });
    adresa.protocol = 'https:';
    return new Response(null, { status: 301, headers: { location: adresa.href } });
  }
  if (pathname !== '/v1/rapoarte') {
    if (!Object.hasOwn(FISIERE, pathname)) return json(404, { eroare: 'negasit' });
    return cerere.method === 'GET' || cerere.method === 'HEAD' ? FISIERE[pathname]() : json(405, { eroare: 'metoda' }, { allow: 'GET' });
  }
  if (cerere.method !== 'POST') return json(405, { eroare: 'metoda' }, { allow: 'POST' });
  const sursa = cerere.headers.get('origin');
  if (sursa && sursa !== origin) return json(403, { eroare: 'origine' });
  if (oprit) return json(503, { eroare: 'oprit' }, { 'retry-after': '3600' });
  if (!/^application\/json\b/i.test(cerere.headers.get('content-type') ?? '')) return json(415, { eroare: 'tip' });

  const text = await citeste(cerere);
  if (text === null) return json(413, { eroare: 'marime' });
  let corp;
  try { corp = JSON.parse(text); } catch { return json(400, { eroare: 'date', campuri: ['corp'] }); }
  const { raport, erori } = valideaza(corp);
  if (erori) return json(400, { eroare: 'date', campuri: erori.filter((c) => /^[a-z_]{1,20}$/.test(c)) });

  try {
    const r = await primeste(raport, cerere.headers.get('cf-connecting-ip') ?? '');
    if (r.stare === 201) return json(201, { numar: r.numar, adresa: r.adresa });
    if (r.stare === 429) return json(429, { eroare: 'prea_multe' }, { 'retry-after': '3600' });
  } catch (e) { console.error('Registrul nu a răspuns:', e.message); }
  return json(503, { eroare: 'indisponibil' }, { 'retry-after': '60' });
}
