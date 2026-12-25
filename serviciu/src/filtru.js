const ELIMINAT = '[eliminat]';
const EMAIL = /[^\s@<>"'(),;:]{1,64}@[^\s@<>"'(),;:]{1,100}\.\p{L}{2,24}/gu;
const IBAN_LEGAT = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/gi;
const IBAN_SPATIAT = /\b[A-Z]{2}\d{2}(?: [A-Z0-9]{4}){3,7}(?: [A-Z0-9]{1,3})?\b/g;
const IBAN_ROMANESC = /\bRO\d{2}(?: ?[A-Z0-9]{4}){5}\b/gi;
const CNP = /(?<!\d)[1-9][ -]?\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[ -]?\d{6}(?!\d)/g;

// Grupările obișnuite ale unui număr românesc, scrise explicit. O regulă mai largă înghite și numărul
// care urmează („0712 345 678 10 prize”) și apoi nu mai recunoaște telefonul.
const S = String.raw`[\s./-]{0,2}`;
const DUPA_ZERO = [
  String.raw`[237]\d{2}\)?(?:${S}\d{3}${S}\d{3}|(?:${S}\d{2}){3})`,
  String.raw`[237]\d\)?(?:${S}\d{3}${S}\d{2}${S}\d{2}|${S}\d{2}${S}\d{3}${S}\d{2}|${S}\d{2}${S}\d{2}${S}\d{3})`,
].join('|');
const TELEFON_ROMANESC = new RegExp(
  String.raw`(?:(?:\+|(?<!\d)00)[\s.-]?40[\s./()-]{0,2}(?:0[\s.)]{0,2})?|\(?(?<!\d)0)(?:${DUPA_ZERO})(?!\d)`, 'g');
const MOBIL_PE_PERECHI = /(?<!\d)07([ .-])\d{2}(?:\1\d{2}){3}(?!\d)/g;
const TELEFON_INTERNATIONAL = /(?:\+|(?<!\d)00(?=[1-9]))\d[\d\s().-]{7,20}\d/g;
const TELEFON_NATIONAL = /\(?(?<!\d)0[237]\d{1,2}\)?(?:[\s./-]{0,2}\d{2,3}){2,4}(?!\d)/g;
const CIFRE_LEGATE = /\d{9,}/g;

const cifre = (s) => s.replace(/\D/g, '').length;

/** Scoate din textul omului e-mailurile, telefoanele, IBAN-urile și șirurile de cel puțin 9 cifre (CNP). */
export function curataText(text) {
  return text
    .replace(EMAIL, ELIMINAT)
    .replace(IBAN_LEGAT, ELIMINAT)
    .replace(IBAN_ROMANESC, ELIMINAT)
    .replace(IBAN_SPATIAT, ELIMINAT)
    .replace(CNP, ELIMINAT)
    .replace(TELEFON_ROMANESC, ELIMINAT)
    .replace(MOBIL_PE_PERECHI, ELIMINAT)
    .replace(TELEFON_INTERNATIONAL, (s) => (cifre(s) >= 9 ? ELIMINAT : s))
    .replace(TELEFON_NATIONAL, (s) => (cifre(s) === 10 ? ELIMINAT : s))
    .replace(CIFRE_LEGATE, ELIMINAT);
}

const TIP_EROARE = /^(Caused by: |Suppressed: )?([\p{L}_$][\w.$<>]*)(?::.*)?$/u;
const CADRE = [
  /^#\d+\s+\S.*\(\S+\)$/, // Dart
  /^\s*#\d+ (?:abs|pc) [0-9a-f]+(?: |$)/, // adrese native sau Dart cu --obfuscate
  /^\s*at [\w.$<>/-]+\([^()]*\)$/, // Java și Kotlin
  /^\s*\.\.\. \d+ (?:more|common frames omitted)$/,
  /^<asynchronous suspension>$/,
  /^\*\*\*(?: \*\*\*)+$/,
  /^(?:pid|os|build_id|isolate_dso_base|vm_instructions|isolate_instructions): ?[\w', :.-]+$/,
];

/**
 * Păstrează doar tipul erorii și lista de apeluri. Mesajul erorii și orice alt rând se pierd,
 * fiindcă pot conține ce a scris omul în aplicație.
 */
export function curataTehnic(text) {
  const randuri = [];
  text.split(/\r?\n/).forEach((rand, i) => {
    const tip = rand.match(TIP_EROARE);
    if (tip && (i === 0 || tip[1])) randuri.push((tip[1] ?? '') + tip[2]);
    else if (CADRE.some((c) => c.test(rand))) randuri.push(rand);
  });
  return randuri.join('\n').replace(EMAIL, ELIMINAT);
}
