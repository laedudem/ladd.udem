/* ─────────────────────────────────────────────────────────────
   LAED · CONECTORES A PORTALES OFICIALES DE ESTUDIOS
   scripts/fuentes-estudios.mjs

   Cada estudio publica sus vacantes en un sistema de reclutamiento
   (ATS) con una API pública de solo lectura: es la misma que usan
   sus propias páginas de carreras. Aquí solo se LEEN vacantes
   publicadas; no se inicia sesión ni se envía nada.

   LinkedIn no tiene una API pública para leer vacantes y sus términos
   prohíben extraerlas automáticamente, por eso no está aquí.

   Para agregar un estudio, agrega una línea en ESTUDIOS con su tipo
   de ATS y su identificador (lo ves en la URL de su página de vacantes).
   ───────────────────────────────────────────────────────────── */

export const ESTUDIOS = [
  // Greenhouse: job-boards.greenhouse.io/<id>
  { estudio: 'Riot Games', tipo: 'greenhouse', id: 'riotgames' },
  { estudio: 'Sony Pictures Imageworks', tipo: 'greenhouse', id: 'sonypicturesimageworks' },
  { estudio: 'Scopely', tipo: 'greenhouse', id: 'scopely' },
  { estudio: '2K', tipo: 'greenhouse', id: '2k' },
  { estudio: 'Rockstar Games', tipo: 'greenhouse', id: 'rockstargames' },
  { estudio: 'Crystal Dynamics', tipo: 'greenhouse', id: 'crystaldynamics' },
  // Agregados el 28/12/2026 tras sondear sus portales en vivo (scripts/sondear-fuentes.mjs).
  // Algunos publican poco, pero cuando abren prácticas o puestos junior aparecen aquí.
  { estudio: 'PlayStation Studios', tipo: 'greenhouse', id: 'sonyinteractiveentertainmentglobal' },
  { estudio: 'Insomniac Games', tipo: 'greenhouse', id: 'insomniac' },
  { estudio: 'Naughty Dog', tipo: 'greenhouse', id: 'naughtydog' },
  { estudio: 'Epic Games', tipo: 'greenhouse', id: 'epicgames' },
  { estudio: 'Bungie', tipo: 'greenhouse', id: 'bungie' },
  { estudio: 'Firaxis Games', tipo: 'greenhouse', id: 'firaxis' },
  { estudio: 'Hangar 13', tipo: 'greenhouse', id: 'hangar13' },
  { estudio: 'Wizards of the Coast / Hasbro', tipo: 'greenhouse', id: 'hasbro' },
  { estudio: 'Sony Pictures Animation', tipo: 'greenhouse', id: 'sonypicturesanimation' },
  { estudio: 'Atomic Cartoons', tipo: 'greenhouse', id: 'atomiccartoons' },
  { estudio: 'LAIKA', tipo: 'greenhouse', id: 'laika' },
  // Ashby: jobs.ashbyhq.com/<id>
  { estudio: 'ArenaNet', tipo: 'ashby', id: 'arenanet' },
  { estudio: 'Glitch Productions', tipo: 'ashby', id: 'glitch' },
  { estudio: 'Voldex', tipo: 'ashby', id: 'voldex' },
  { estudio: 'Voodoo', tipo: 'ashby', id: 'voodoo' },
  { estudio: 'Supercell', tipo: 'ashby', id: 'supercell' },
  // SmartRecruiters: jobs.smartrecruiters.com/<id>
  { estudio: 'DreamWorks Animation', tipo: 'smartrecruiters', id: 'NBCUniversal3', q: 'DreamWorks' },
  { estudio: 'Ubisoft', tipo: 'smartrecruiters', id: 'Ubisoft2' },
  { estudio: 'Rodeo FX', tipo: 'smartrecruiters', id: 'RodeoFX' },
  { estudio: 'Outpost VFX', tipo: 'smartrecruiters', id: 'OutpostVFX' },
  { estudio: 'CD PROJEKT RED', tipo: 'smartrecruiters', id: 'CDPROJEKTRED' },
  // Recruitee: <id>.recruitee.com
  { estudio: 'Framestore', tipo: 'recruitee', id: 'framestore' },
  // Lever: jobs.lever.co/<id>
  { estudio: 'Skydance Animation', tipo: 'lever', id: 'skydance' },
  { estudio: 'Larian Studios', tipo: 'lever', id: 'larian' },
  { estudio: 'Jam City', tipo: 'lever', id: 'jamcity' },
  { estudio: 'Kabam', tipo: 'lever', id: 'kabam' },
  { estudio: 'Blackbird Interactive', tipo: 'lever', id: 'blackbirdinteractive' },
  { estudio: 'Peak Games', tipo: 'lever', id: 'peakgames' },
  { estudio: 'Cypher Games', tipo: 'lever', id: 'cypher-games' },
  { estudio: 'Loop Games', tipo: 'lever', id: 'loopgames' },
  // Workable: apply.workable.com/<id>
  { estudio: 'Keywords Studios', tipo: 'workable', id: 'keywords-intl1' },
  // Eightfold
  { estudio: 'Netflix', tipo: 'netflix' },
  // Workday: <tenant>.<wd>.myworkdayjobs.com/<site>
  { estudio: 'Disney (WDAS, Pixar, ILM, Disney TV Animation)', tipo: 'workday', host: 'disney.wd5.myworkdayjobs.com', tenant: 'disney', site: 'disneycareer' },
  { estudio: 'Activision Blizzard (Blizzard, Infinity Ward…)', tipo: 'workday', host: 'xboxgaming.wd1.myworkdayjobs.com', tenant: 'xboxgaming', site: 'External' },
  { estudio: 'Paramount (Nickelodeon Animation)', tipo: 'workday', host: 'paramount.wd5.myworkdayjobs.com', tenant: 'paramount', site: 'ParamountCareers', q: 'Nickelodeon' }
];

// Búsquedas para portales grandes, donde no conviene leer todo.
const BUSQUEDAS = ['intern', 'artist', 'animator', 'junior', 'apprentice', 'trainee'];

const UA = { 'User-Agent': 'LAED-UDEM-bolsa/1.0 (+https://laedudem.github.io/ladd.udem/)', Accept: 'application/json' };
// Reintenta cuando el portal pide esperar (429) o falla temporalmente (5xx): Workday limita las consultas seguidas.
async function getJSON(url, opt = {}) {
  for (let intento = 1; ; intento++) {
    const r = await fetch(url, { ...opt, headers: { ...UA, ...(opt.headers || {}) }, signal: AbortSignal.timeout(30000) });
    if (r.ok) return r.json();
    if ((r.status === 429 || r.status >= 500) && intento < 3) { await new Promise((ok) => setTimeout(ok, 15000 * intento)); continue; }
    throw new Error(`HTTP ${r.status}`);
  }
}
const iso = (d) => { const t = new Date(d); return isNaN(t) ? null : t.toISOString().slice(0, 10); };

/* Cada conector devuelve [{ estudio, puesto, ubicacion, remoto, pub, url }] */
const CONECTORES = {
  async greenhouse(e) {
    const d = await getJSON(`https://boards-api.greenhouse.io/v1/boards/${e.id}/jobs`);
    return d.jobs.map((j) => ({ puesto: j.title, ubicacion: j.location?.name || '', pub: iso(j.first_published || j.updated_at), url: j.absolute_url }));
  },
  async ashby(e) {
    const d = await getJSON(`https://api.ashbyhq.com/posting-api/job-board/${e.id}`);
    return d.jobs.filter((j) => j.isListed !== false).map((j) => ({ puesto: j.title, ubicacion: j.location || '', remoto: !!j.isRemote, pub: iso(j.publishedAt), url: j.jobUrl }));
  },
  async smartrecruiters(e) {
    const out = [];
    for (let offset = 0; offset < 1000; offset += 100) {
      const q = e.q ? `&q=${encodeURIComponent(e.q)}` : '';
      const d = await getJSON(`https://api.smartrecruiters.com/v1/companies/${e.id}/postings?limit=100&offset=${offset}${q}`);
      for (const j of d.content || []) {
        const l = j.location || {};
        out.push({ puesto: j.name, ubicacion: [l.city, l.region, l.country].filter(Boolean).join(', '), pais_codigo: l.country, remoto: !!l.remote, pub: iso(j.releasedDate), url: `https://jobs.smartrecruiters.com/${e.id}/${j.id}` });
      }
      if (!d.content || d.content.length < 100) break;
    }
    return out;
  },
  async recruitee(e) {
    const d = await getJSON(`https://${e.id}.recruitee.com/api/offers/`);
    return d.offers.map((j) => ({ puesto: j.title, ubicacion: [j.city, j.state_name, j.country].filter(Boolean).join(', '), remoto: !!j.remote, pub: iso(j.published_at), url: j.careers_url }));
  },
  async lever(e) {
    const d = await getJSON(`https://api.lever.co/v0/postings/${e.id}?mode=json`);
    return d.map((j) => ({ puesto: j.text, ubicacion: j.categories?.location || '', remoto: /remote/i.test(j.workplaceType || ''), pub: iso(j.createdAt), url: j.hostedUrl }));
  },
  async workable(e) {
    const d = await getJSON(`https://apply.workable.com/api/v1/widget/accounts/${e.id}`);
    return (d.jobs || []).map((j) => ({ puesto: j.title, ubicacion: [j.city, j.state, j.country].filter(Boolean).join(', '), remoto: !!j.telecommuting, pub: iso(j.published_on || j.created_at), url: j.url || j.shortlink }));
  },
  async netflix() {
    const vistos = new Map();
    for (const q of ['animation', 'artist', 'intern']) {
      const d = await getJSON(`https://explore.jobs.netflix.net/api/apply/v2/jobs?domain=netflix.com&query=${q}&start=0&num=100`);
      for (const j of d.positions || []) vistos.set(j.id, { puesto: j.name, ubicacion: j.location || '', pub: j.t_create ? iso(j.t_create * 1000) : null, url: j.canonicalPositionUrl || `https://explore.jobs.netflix.net/careers/job/${j.id}` });
    }
    return [...vistos.values()];
  },
  async workday(e) {
    const vistos = new Map();
    const base = `https://${e.host}/wday/cxs/${e.tenant}/${e.site}/jobs`;
    for (const q of BUSQUEDAS) {
      const d = await getJSON(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: e.q ? `${e.q} ${q}` : q }) });
      for (const j of d.jobPostings || []) {
        if (!j.externalPath || vistos.has(j.externalPath)) continue;
        vistos.set(j.externalPath, { puesto: j.title, ubicacion: j.locationsText || '', remoto: /remote/i.test(j.remoteType || j.locationsText || ''), pub: postedOn(j.postedOn), url: `https://${e.host}/${e.site}${j.externalPath}` });
      }
    }
    return [...vistos.values()];
  }
};

// Workday dice "Posted Today", "Posted Yesterday", "Posted 3 Days Ago", "Posted 30+ Days Ago".
function postedOn(t) {
  t = String(t || '').toLowerCase();
  const hoy = new Date();
  if (t.includes('today')) return iso(hoy);
  if (t.includes('yesterday')) return iso(hoy.getTime() - 864e5);
  const m = t.match(/(\d+)\+?\s+days?/);
  if (m) return t.includes('+') ? null : iso(hoy.getTime() - +m[1] * 864e5);
  return null;
}

/* Lee todos los estudios (o la lista que se le pase, como los programas de prácticas). Un estudio que falla no detiene a los demás. */
export async function leerEstudios(lista = ESTUDIOS) {
  const estado = [];
  const vacantes = [];
  for (const e of lista) {
    try {
      const leidas = await CONECTORES[e.tipo](e);
      leidas.forEach((v) => vacantes.push({ ...v, estudio: e.estudio, ats: e.tipo }));
      estado.push({ estudio: e.estudio, ok: true, leidas: leidas.length });
    } catch (err) {
      estado.push({ estudio: e.estudio, ok: false, error: err.message });
    }
  }
  return { vacantes, estado };
}
