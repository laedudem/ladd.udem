#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────
   LAED · CATÁLOGOS EN FIRESTORE PARA EL WORKFLOW DE LA BOLSA
   scripts/catalogo-firestore.mjs   (Node 20+, sin dependencias)

   Lo usa .github/workflows/actualizar-vacantes.yml. Se autentica SIN
   LLAVES: el workflow obtiene un token de acceso de corta duración con
   Workload Identity Federation (GitHub → Google Cloud) y lo pasa en la
   variable ACCESS_TOKEN.

     node scripts/catalogo-firestore.mjs bajar <proyecto> <catálogo> <archivo>
       Descarga catalogos/<catálogo> y lo guarda en <archivo>. Si no existe,
       no hace nada (primera vez).
     node scripts/catalogo-firestore.mjs subir <proyecto> <catálogo> <archivo>
       Sube <archivo> a catalogos/<catálogo> si cambió, y deja constancia en
       la bitácora. Cada catálogo lo lee solo su audiencia (AUDIENCIA, abajo).
   ───────────────────────────────────────────────────────────── */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';

const [accion, proyecto, catalogo, archivo] = process.argv.slice(2);
const TOKEN = process.env.ACCESS_TOKEN;
// La bolsa es solo para ExLAED (decisión de la coordinación, 28 de diciembre de 2026).
// Las vacantes de prácticas las ven alumnos (desde 7.º semestre, en la página de Prácticas) y profesores;
// las prácticas verificadas a mano solo las necesita el workflow y la coordinación.
const AUDIENCIA = { vacantes: ['exlaed'], 'vacantes-curadas': ['exlaed'], 'practicas-vacantes': ['alumno', 'profesor'], 'practicas-curadas': ['profesor'],
  // Registro interno de prácticas descartadas: ningún rol lo tiene en su audiencia, así que solo lo lee la administración.
  'practicas-descartes': ['administracion'] };
if (!['bajar', 'subir'].includes(accion) || !proyecto || !/^[a-z0-9-]{3,40}$/.test(catalogo || '') || !archivo) {
  console.error('Uso: catalogo-firestore.mjs bajar|subir <proyecto> <catálogo> <archivo>'); process.exit(2);
}
if (!TOKEN) { console.error('Falta ACCESS_TOKEN (lo entrega el paso de autenticación del workflow).'); process.exit(2); }

const BASE = `https://firestore.googleapis.com/v1/projects/${proyecto}/databases/(default)/documents`;
const H = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };
async function api(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: H, signal: AbortSignal.timeout(60000) });
  const t = await r.text();
  if (r.status === 404 && (!opt.method || opt.method === 'GET')) return null;
  if (!r.ok) throw new Error(`Firestore HTTP ${r.status}: ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : {};
}
// En main no existe la carpeta bolsa/ (las páginas de la Comunidad llegan en la Fase 5): se crea al vuelo.
mkdirSync(dirname(archivo), { recursive: true });
const huella = (t) => createHash('sha256').update(t, 'utf8').digest('hex');

try {
  const doc = await api(`${BASE}/catalogos/${catalogo}`);
  if (accion === 'bajar') {
    if (!doc) { console.log(`catalogos/${catalogo} todavía no existe en ${proyecto}: se empieza sin datos anteriores.`); process.exit(0); }
    writeFileSync(archivo, doc.fields.datos.stringValue);
    console.log(`Descargado catalogos/${catalogo} (versión ${doc.fields.version?.integerValue || '?'}) de ${proyecto}.`);
    process.exit(0);
  }
  if (!existsSync(archivo)) throw new Error(`No existe ${archivo}`);
  const datos = JSON.stringify(JSON.parse(readFileSync(archivo, 'utf8')));
  const bytes = Buffer.byteLength(datos, 'utf8');
  if (bytes > 900000) throw new Error(`El catálogo pesa ${Math.round(bytes / 1024)} KB; el máximo es 879 KB.`);
  const h = huella(datos);
  if (doc && doc.fields.huella?.stringValue === h) { console.log(`Sin cambios en catalogos/${catalogo} (${proyecto}).`); process.exit(0); }
  const version = (doc ? Number(doc.fields.version?.integerValue || 0) : 0) + 1;
  const aud = AUDIENCIA[catalogo] || ['exlaed'];
  const id = 'acc_' + createHash('sha256').update(catalogo + Date.now() + Math.random()).digest('hex').slice(0, 24);
  const total = JSON.parse(datos).total;
  await api(`${BASE}:commit`, { method: 'POST', body: JSON.stringify({ writes: [
    { update: { name: `projects/${proyecto}/databases/(default)/documents/catalogos/${catalogo}`, fields: {
      audiencia: { arrayValue: { values: aud.map((r) => ({ stringValue: r })) } },
      datos: { stringValue: datos }, huella: { stringValue: h }, bytes: { integerValue: String(bytes) },
      archivo: { stringValue: 'GitHub Actions · ' + (catalogo.startsWith('practicas') ? 'actualizar-practicas' : 'actualizar-vacantes') }, version: { integerValue: String(version) } } },
      updateTransforms: [{ fieldPath: 'actualizado', setToServerValue: 'REQUEST_TIME' }] },
    { update: { name: `projects/${proyecto}/databases/(default)/documents/auditoria/${id}`, fields: {
      accion: { stringValue: 'cargar_catalogo' }, actor: { stringValue: catalogo.startsWith('practicas') ? 'practicas-github' : 'bolsa-github' }, objetivo: { stringValue: `catalogos/${catalogo}` },
      detalle: { stringValue: `Actualización diaria de ${catalogo.startsWith('practicas') ? 'prácticas profesionales' : 'la bolsa'}: ${total ?? '?'} vacantes (${Math.round(bytes / 1024)} KB).` } } },
      updateTransforms: [{ fieldPath: 'fecha', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }
  ] }) });
  console.log(`Subido catalogos/${catalogo} versión ${version} a ${proyecto}: ${total ?? '?'} vacantes, ${Math.round(bytes / 1024)} KB.`);
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exit(1);
}
