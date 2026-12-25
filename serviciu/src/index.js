import { DurableObject } from 'cloudflare:workers';
import { GitHub } from './github.js';
import { raspunde } from './http.js';
import { Registru } from './registru.js';

const ZI = 24 * 3600_000;

/** Un singur obiect ține registrul, ca verificarea dublurilor și limitele să fie exacte. */
export class RegistruDurabil extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const github = new GitHub({ api: env.GITHUB_API, repo: env.GITHUB_REPO, cheie: env.GITHUB_TOKEN });
    this.registru = new Registru(ctx.storage.sql, github);
    ctx.blockConcurrencyWhile(async () => {
      if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + ZI);
    });
  }

  primeste(raport, ip) { return this.registru.primeste(raport, ip); }

  async alarm() {
    this.registru.curata();
    await this.ctx.storage.setAlarm(Date.now() + ZI);
  }
}

export default {
  fetch(cerere, env) {
    return raspunde(cerere, {
      local: Boolean(env.GITHUB_API), // pus doar de testul cap-coadă, care merge prin http
      oprit: env.OPRIT === 'da' || !env.GITHUB_TOKEN,
      primeste: (raport, ip) => env.REGISTRU.get(env.REGISTRU.idFromName('registru')).primeste(raport, ip),
    });
  },
};
