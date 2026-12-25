import { APLICATII } from './aplicatii.js';

const optiuni = Object.entries(APLICATII)
  .sort(([, a], [, b]) => a.nume.localeCompare(b.nume, 'ro'))
  .map(([pachet, a]) => `<option value="${pachet}" data-scurt="${a.eticheta}">${a.nume}</option>`).join('');

/** Formularul web, pentru aplicațiile fără formular propriu și pentru codul QR de pe televizor. */
export const PAGINA = `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<title>Raportează o problemă sau o idee</title>
<link rel="stylesheet" href="/formular.css">
<script src="/formular.js" defer></script>
</head>
<body>
<main>
<h1 data-t="titlu">Raportează o problemă sau o idee</h1>
<form id="formular" novalidate>
  <label for="aplicatie" data-t="aplicatie">Aplicația</label>
  <select id="aplicatie" required><option value="" data-t="alege">Alege aplicația</option>${optiuni}</select>
  <fieldset>
    <legend data-t="tip">Despre ce este vorba?</legend>
    <label><input type="radio" name="tip" value="problema" checked> <span data-t="problema">Problemă</span></label>
    <label><input type="radio" name="tip" value="idee"> <span data-t="idee">Idee</span></label>
    <label><input type="radio" name="tip" value="intrebare"> <span data-t="intrebare">Întrebare</span></label>
    <label><input type="radio" name="tip" value="altceva"> <span data-t="altceva">Altceva</span></label>
  </fieldset>
  <label for="mesaj" data-t="mesaj">Descrie pe scurt</label>
  <textarea id="mesaj" rows="7" maxlength="4000" required aria-describedby="nota"></textarea>
  <p id="nota" data-t="nota">Raportul va fi public pe GitHub, fără numele tău. Nu scrie nume, adrese, telefoane sau date ale clienților.</p>
  <button id="trimite" data-t="trimite">Trimite</button>
  <p id="stare" role="status"></p>
</form>
<noscript>Formularul are nevoie de JavaScript. <a href="https://github.com/CristianCasapu/aplicatii-rapoarte/issues/new?template=raport.yml">Scrie direct pe GitHub</a>.</noscript>
</main>
</body>
</html>`;

export const STIL = `:root{--fond:#f6f7f4;--text:#1d2420;--slab:#4d5851;--linie:#7b877f;--camp:#fff;--accent:#1f5c41;--pe-accent:#fff;--gresit:#a3271b}
@media (prefers-color-scheme:dark){:root{--fond:#141916;--text:#e9eeea;--slab:#b3beb7;--linie:#7d8a82;--camp:#1d2420;--accent:#8fd3b0;--pe-accent:#10271c;--gresit:#ffb4a8}}
*{box-sizing:border-box}
body{margin:0;background:var(--fond);color:var(--text);font:1.0625rem/1.5 system-ui,sans-serif}
main{max-width:36rem;margin:0 auto;padding:2rem 1.25rem 3rem}
h1{font-size:1.625rem;line-height:1.25;margin:0 0 1.5rem;text-wrap:balance}
form>label,legend{display:block;font-weight:600;margin:0 0 .5rem;padding:0}
select,textarea{width:100%;min-height:3rem;margin:0 0 1.5rem;padding:.75rem;font:inherit;color:inherit;background:var(--camp);border:1px solid var(--linie);border-radius:.5rem}
textarea{resize:vertical;margin-bottom:.75rem}
fieldset{border:0;margin:0 0 1.5rem;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:0 1rem}
fieldset label{display:flex;align-items:center;gap:.625rem;min-height:3rem}
input{width:1.25rem;height:1.25rem;margin:0;accent-color:var(--accent)}
#nota{color:var(--slab);margin:0 0 1.5rem}
button{min-height:3rem;padding:.75rem 1.75rem;font:inherit;font-weight:600;color:var(--pe-accent);background:var(--accent);border:0;border-radius:.5rem;cursor:pointer}
button:disabled{opacity:.6;cursor:default}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
#stare{min-height:1.5rem;margin:1rem 0 0}
#stare.gresit{color:var(--gresit)}
a{color:var(--accent)}`;

export const SCRIPT = `'use strict';
const EN = {
  titlu: 'Report a problem or an idea', aplicatie: 'App', alege: 'Choose the app', tip: 'What is it about?',
  problema: 'Problem', idee: 'Idea', intrebare: 'Question', altceva: 'Something else', mesaj: 'Describe it briefly',
  nota: 'Your report will be public on GitHub, without your name. Please leave out names, addresses, phone numbers and other personal data.',
  trimite: 'Send', trimit: 'Sending…', multumim: 'Thank you! Your report is number ', vezi: 'See the report',
  scurt: 'Write at least 10 characters.', fara: 'Choose the app.', multe: 'Too many reports from this network. Try again in an hour.',
  picat: 'The report was not sent. Your text is still here; try again.',
};
const RO = {
  trimit: 'Se trimite…', multumim: 'Mulțumim! Raportul are numărul ', vezi: 'Vezi raportul',
  scurt: 'Scrie cel puțin 10 caractere.', fara: 'Alege aplicația.', multe: 'Prea multe rapoarte din această rețea. Încearcă din nou peste o oră.',
  picat: 'Raportul nu a fost trimis. Textul a rămas aici; încearcă din nou.',
};
const parametri = new URLSearchParams(location.search);
const limba = (parametri.get('limba') || navigator.language || 'ro').slice(0, 2).toLowerCase();
const inRomana = limba === 'ro';
const T = inRomana ? RO : EN;
const $ = (id) => document.getElementById(id);
if (!inRomana) {
  document.documentElement.lang = 'en';
  document.title = EN.titlu;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = EN[e.dataset.t];
}
const ceruta = parametri.get('app');
for (const o of $('aplicatie').options) if (ceruta && o.dataset.scurt === ceruta) o.selected = true;

const idNou = () => crypto.randomUUID();
let id = idNou();
function spune(text, gresit, camp) {
  $('stare').textContent = text; $('stare').className = gresit ? 'gresit' : '';
  if (camp) camp.focus();
}
$('formular').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const mesaj = $('mesaj').value.trim();
  if (!$('aplicatie').value) return spune(T.fara, true, $('aplicatie'));
  if (mesaj.length < 10) return spune(T.scurt, true, $('mesaj'));
  const raport = { id, aplicatie: $('aplicatie').value, tip: new FormData($('formular')).get('tip') || document.querySelector('[name=tip]:checked').value, mesaj, limba, canal: 'web' };
  const versiune = parametri.get('v');
  if (versiune && /^[\\w.+-]{1,32}$/.test(versiune)) raport.versiune = versiune;
  $('trimite').disabled = true; spune(T.trimit);
  try {
    const r = await fetch('/v1/rapoarte', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(raport) });
    if (r.status === 429) return spune(T.multe, true);
    if (r.status !== 201) return spune(T.picat, true);
    const { numar, adresa } = await r.json();
    spune(T.multumim + numar + '. ');
    const a = document.createElement('a'); a.href = adresa; a.textContent = T.vezi; $('stare').append(a);
    $('mesaj').value = ''; id = idNou();
  } catch { spune(T.picat, true); } finally { $('trimite').disabled = false; }
});
`;
