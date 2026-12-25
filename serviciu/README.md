# Serviciul de raportare

Primește rapoartele din aplicații și le transformă în tichete GitHub, ca oamenii să poată raporta fără cont. Rulează pe Cloudflare Workers, cu un singur Durable Object.

## Ce păstrează

- **În GitHub, public:** textul filtrat, aplicația, versiunea, modelul dispozitivului, versiunea Android, limba.
- **În serviciu:** identificatorul raportului și numărul tichetului (30 de zile), amprentele erorilor cunoscute, contoarele pentru limite. Adresa IP nu se păstrează în clar: doar o amprentă a ei, cu o cheie care se schimbă zilnic.

Din text se scot e-mailurile, telefoanele, IBAN-urile și șirurile de cel puțin 9 cifre. Din rapoartele de erori se păstrează doar tipul erorii și lista de apeluri. Filtrul nu recunoaște nume, adrese poștale sau un telefon românesc scris fără zero și fără prefix („712 345 678”): arată la fel ca o listă de lungimi.

[`teste/vectori-filtru.json`](teste/vectori-filtru.json) are exemple comune: filtrul din fiecare aplicație trebuie să dea aceleași rezultate.

## Adrese

| Adresă | Ce face |
|---|---|
| `POST /v1/rapoarte` | primește un raport JSON |
| `GET /v1/stare` | arată că serviciul răspunde |
| `GET /?app=<eticheta>&v=<versiune>&limba=<cod>` | formularul web, în română sau engleză |

Câmpurile sunt verificate în [`src/validare.js`](src/validare.js). Un câmp necunoscut este refuzat, ca să nu ajungă public ceva trimis din greșeală.

Răspunsuri: `201 {"numar", "adresa"}`, `400 {"campuri"}`, `413`, `415`, `429`, `503`. La `429` și `503`, aplicația păstrează textul și poate reîncerca cu același `id`.

Limite: 10 rapoarte pe oră de la o adresă, 200 pe zi în total, 50 de erori noi pe zi.

## Dezvoltare

```
npm install
npm test            # teste unitare
npm run cap-coada   # serviciul real, local, cu un GitHub fals
```

O aplicație nouă se adaugă în [`src/aplicatii.js`](src/aplicatii.js), cu eticheta `app:<nume>` în repo.

## Publicare

1. `npx wrangler login`
2. `npm run deploy`
3. `npx wrangler secret put GITHUB_TOKEN`: un token „fine-grained”, doar pentru repo-ul de rapoarte, cu permisiunea **Issues: Read and write**.

Până se pune cheia, serviciul răspunde `503`. Ca să-l oprești, pune `"OPRIT": "da"` în `wrangler.jsonc` și publică din nou.
