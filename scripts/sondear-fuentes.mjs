#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────
   LAED · SONDEO DE FUENTES NUEVAS PARA LA BOLSA
   scripts/sondear-fuentes.mjs   (Node 20+, sin dependencias)

   Prueba portales de empleo de estudios (APIs públicas de solo lectura de
   sus sistemas de reclutamiento) y reporta cuáles responden y cuántas
   vacantes de arte, de nivel inicial y abiertas a remoto/México/LATAM tienen.
   No guarda nada. Sirve para decidir qué agregar a fuentes-estudios.mjs.
   ───────────────────────────────────────────────────────────── */
const C = [
  ['greenhouse', 'sonyinteractiveentertainmentglobal'], ['greenhouse', 'insomniac'], ['greenhouse', 'naughtydog'], ['greenhouse', 'firaxis'],
  ['greenhouse', 'atomiccartoons'], ['greenhouse', 'hangar13'], ['greenhouse', 'hasbro'], ['greenhouse', 'epicgames'], ['greenhouse', 'bungie'],
  ['greenhouse', 'reelfx'], ['greenhouse', 'laika'], ['greenhouse', 'psyop'], ['greenhouse', 'buck'], ['greenhouse', 'titmouse'],
  ['greenhouse', 'bentoboxentertainment'], ['greenhouse', 'digitaldomain'], ['greenhouse', 'pixomondo'], ['greenhouse', 'dneg'],
  ['greenhouse', 'wetafx'], ['greenhouse', 'cinesite'], ['greenhouse', 'roblox'], ['greenhouse', 'zynga'], ['greenhouse', 'remedyentertainment'],
  ['greenhouse', 'thatgamecompany'], ['greenhouse', 'doublefine'], ['greenhouse', 'mercurysteam'], ['greenhouse', 'tequilaworks'],
  ['greenhouse', 'cartoonsaloon'], ['greenhouse', 'bluezoo'], ['greenhouse', 'jellyfishpictures'], ['greenhouse', 'axisstudios'],
  ['greenhouse', 'sonypicturesanimation'], ['greenhouse', 'brownbagfilms'], ['greenhouse', 'milkvfx'], ['greenhouse', 'ioi'],
  ['greenhouse', 'paradoxinteractive'], ['greenhouse', 'gearbox'], ['greenhouse', 'kabam'], ['greenhouse', 'playtika'], ['greenhouse', 'netease'],
  ['greenhouse', 'unity3d'], ['greenhouse', 'blur'], ['greenhouse', 'goodbyekansas'], ['greenhouse', 'mikrosanimation'], ['greenhouse', 'illumination'],
  ['lever', 'larian'], ['lever', 'peakgames'], ['lever', 'blackbirdinteractive'], ['lever', 'jamcity'], ['lever', 'cypher-games'], ['lever', 'loopgames'],
  ['lever', 'kabam'], ['lever', 'embark'], ['lever', 'sumo-digital'], ['lever', 'pixelberry'], ['lever', 'ilm'], ['lever', 'dneg'], ['lever', 'wetafx'],
  ['ashby', 'voodoo'], ['ashby', 'supercell'], ['ashby', 'embark-studios'], ['ashby', 'remedy'], ['ashby', 'moon-studios'], ['ashby', 'ruckus-games'],
  ['smartrecruiters', 'CDPROJEKTRED'], ['smartrecruiters', 'Virtuos'], ['smartrecruiters', 'Gameloft'], ['smartrecruiters', 'WetaFX'],
  ['smartrecruiters', 'DNEG'], ['smartrecruiters', 'Pixomondo'], ['smartrecruiters', 'SquareEnix'], ['smartrecruiters', 'Technicolor'],
  ['recruitee', 'remedy'], ['recruitee', 'pinkman'], ['workable', 'pinkman-tv'], ['workable', 'virtuos']
];
const ARTE = /\b(artist|animator|animation|rigg|lighting|lighter|compositor|compositing|fx|vfx|modell?er|texture|texturing|surfacing|concept|storyboard|technical art|tech art|layout|matte|lookdev|cfx|groom|environment art|character art)\b/i;
const INICIAL = /\b(intern(ship)?|trainee|apprentice|graduate|junior|jr\.?|entry|associate|co-?op|student|early career)\b/i;
const ABIERTA = /\b(remote|anywhere|worldwide|latam|latin america|mexico|méxico|americas|montevideo|bogot|buenos aires|são paulo|sao paulo|santiago|lima)\b/i;
const UA = { 'User-Agent': 'LAED-UDEM-bolsa/1.0 (+https://laedudem.github.io/ladd.udem/)', Accept: 'application/json' };
async function j(url) { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
const LEER = {
  greenhouse: async (id) => (await j(`https://boards-api.greenhouse.io/v1/boards/${id}/jobs`)).jobs.map((x) => [x.title, x.location?.name || '']),
  lever: async (id) => (await j(`https://api.lever.co/v0/postings/${id}?mode=json`)).map((x) => [x.text, (x.categories?.location || '') + ' ' + (x.workplaceType || '')]),
  ashby: async (id) => (await j(`https://api.ashbyhq.com/posting-api/job-board/${id}`)).jobs.map((x) => [x.title, (x.location || '') + (x.isRemote ? ' remote' : '')]),
  smartrecruiters: async (id) => (await j(`https://api.smartrecruiters.com/v1/companies/${id}/postings?limit=100`)).content.map((x) => [x.name, [x.location?.city, x.location?.country, x.location?.remote ? 'remote' : ''].join(' ')]),
  recruitee: async (id) => (await j(`https://${id}.recruitee.com/api/offers/`)).offers.map((x) => [x.title, (x.location || '') + (x.remote ? ' remote' : '')]),
  workable: async (id) => (await j(`https://apply.workable.com/api/v1/widget/accounts/${id}`)).jobs.map((x) => [x.title, [x.city, x.country, x.telecommuting ? 'remote' : ''].join(' ')])
};
const filas = [];
for (const [tipo, id] of C) {
  try {
    const l = await LEER[tipo](id);
    const arte = l.filter(([t]) => ARTE.test(t));
    filas.push({ tipo, id, total: l.length, arte: arte.length, inicial: arte.filter(([t]) => INICIAL.test(t)).length, abiertas: arte.filter(([, u]) => ABIERTA.test(u)).length, ej: arte.slice(0, 2).map(([t, u]) => t + ' — ' + u).join(' | ') });
  } catch (e) { filas.push({ tipo, id, error: e.message }); }
  await new Promise((r) => setTimeout(r, 400));
}
// Feed RSS público de Game Developer (antes Gamasutra), pensado para sindicación
try {
  const r = await fetch('https://jobs.gamasutra.com/xml_feed/site/wj/', { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(25000) });
  const t = await r.text(); const items = (t.match(/<item>/g) || []).length;
  filas.push({ tipo: 'rss', id: 'gamedeveloper-jobs', total: items, arte: (t.match(/<title><!\[CDATA\[[^\]]*(artist|animator|vfx|fx)[^\]]*\]\]><\/title>/gi) || []).length, estado: r.status });
} catch (e) { filas.push({ tipo: 'rss', id: 'gamedeveloper-jobs', error: e.message }); }
for (const f of filas) console.log('SONDEO ' + JSON.stringify(f));
const ok = filas.filter((f) => !f.error && f.arte > 0);
console.log(`RESUMEN ${ok.length} fuentes con vacantes de arte de ${filas.length} probadas`);
