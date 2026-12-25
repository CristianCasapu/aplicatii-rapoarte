export class GitHub {
  #api; #repo; #cheie;
  constructor({ api = 'https://api.github.com', repo, cheie }) { this.#api = api; this.#repo = repo; this.#cheie = cheie; }

  async #cere(metoda, cale, corp) {
    const r = await fetch(`${this.#api}/repos/${this.#repo}/issues${cale}`, {
      method: metoda,
      headers: {
        authorization: `Bearer ${this.#cheie}`, accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28', 'user-agent': 'aplicatii-rapoarte', 'content-type': 'application/json',
      },
      body: corp && JSON.stringify(corp),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) { await r.body?.cancel(); throw new Error(`GitHub a răspuns ${r.status} la ${metoda}`); }
    return r.json();
  }

  async creeaza({ title, body, labels }) {
    const t = await this.#cere('POST', '', { title, body, labels });
    return { numar: t.number, adresa: t.html_url };
  }
  async deschis(numar) { return (await this.#cere('GET', `/${numar}`)).state === 'open'; }
  async comenteaza(numar, text) { await this.#cere('POST', `/${numar}/comments`, { body: text }); }
}
