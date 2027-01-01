#!/usr/bin/env node
/* Diagnóstico de SOLO LECTURA de Comunidad LAED (1/1/2027): recursos cargados, subidas, evaluación,
 * padrón/cuentas (solo conteos) y actividad del procesador (conteos de la bitácora).
 *
 * En Cloud Shell (con tu cuenta de propietario):
 *   cd ~/ladd.udem && git pull origin comunidad-fase5
 *   ACCESS_TOKEN=$(gcloud auth print-access-token) node scripts/diagnostico-recursos.mjs comunidad-laed ~/respaldo-recursos.json
 *
 * No escribe nada en Firestore. La salida NO incluye títulos, nombres, correos, uid ni claves, para poder
 * compartirla: cada autor aparece como «autor 1, 2…» y cada documento por los primeros 6 caracteres de su id.
 * Si se indica [respaldo.json], guarda en tu Cloud Shell una copia completa de recursos, recursos_eval y
 * subidas (sin las partes del archivo), como respaldo antes de cualquier corrección. Ese archivo no se comparte.
 */
import { writeFileSync, chmodSync } from 'node:fs';

const [proyecto, archivo] = process.argv.slice(2);
if (!/^[a-z0-9-]{3,40}$/.test(proyecto || '')) { console.error('Uso: diagnostico-recursos.mjs <proyecto> [respaldo.json]'); process.exit(2); }
const TOKEN = process.env.ACCESS_TOKEN;
if (!TOKEN) { console.error('Falta ACCESS_TOKEN.'); process.exit(2); }
const RAIZ = `projects/${proyecto}/databases/(default)/documents`;
const BASE = `https://firestore.googleapis.com/v1/${RAIZ}`;
const H = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', 'x-goog-user-project': proyecto };

async function api(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: H, signal: AbortSignal.timeout(60000) });
  const t = await r.text();
  if (!r.ok) throw new Error(`Firestore HTTP ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
}
function val(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
  if ('mapValue' in v) return campos(v.mapValue.fields || {});
  return '(' + Object.keys(v)[0] + ')';
}
function campos(f) { return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, val(v)])); }
async function todos(col, padre = '') {
  const out = []; let tok = '';
  do {
    const d = await api(`${BASE}${padre}/${col}?pageSize=300${tok ? '&pageToken=' + encodeURIComponent(tok) : ''}`);
    (d.documents || []).forEach((x) => out.push({ id: x.name.split('/').pop(), ...campos(x.fields || {}), _creadoDoc: x.createTime, _cambioDoc: x.updateTime }));
    tok = d.nextPageToken || '';
  } while (tok);
  return out;
}
async function contarPartes(sid) {
  const q = { structuredQuery: { from: [{ collectionId: 'partes' }], select: { fields: [{ fieldPath: '__name__' }] } } };
  const r = await api(`${BASE}/subidas/${sid}:runQuery`, { method: 'POST', body: JSON.stringify(q) });
  return r.filter((x) => x.document).length;
}
async function desde(col, campo, iso) {
  const q = { structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: campo }, op: 'GREATER_THAN', value: { timestampValue: iso } } }, limit: 5000 } };
  const r = await api(`${BASE}:runQuery`, { method: 'POST', body: JSON.stringify(q) });
  return r.filter((x) => x.document).map((x) => campos(x.document.fields || {}));
}
const corto = (s) => String(s || '').slice(0, 6) || '—';
const hora = (s) => s ? new Date(s).toLocaleString('es-MX', { timeZone: 'America/Monterrey', dateStyle: 'short', timeStyle: 'short' }) : '—';

const recursos = await todos('recursos');
const evals = await todos('recursos_eval');
const subidas = await todos('subidas');
const autores = {}; let na = 0;
const autor = (u) => u ? (autores[u] = autores[u] || 'autor ' + (++na)) : '—';
const ev = Object.fromEntries(evals.map((e) => [e.id, e]));
const sub = {};
for (const s of subidas) { s._partes = await contarPartes(s.id); (sub[s.recurso] = sub[s.recurso] || []).push(s); }

console.log(`\n== Recursos (${recursos.length} documentos) ==`);
const porEstado = {};
recursos.forEach((r) => { const k = (r.origen || 'catálogo') + ' · ' + (r.estado || '(sin estado)'); porEstado[k] = (porEstado[k] || 0) + 1; });
Object.entries(porEstado).sort().forEach(([k, n]) => console.log(`  ${k}: ${n}`));

console.log('\nid     | estado      | tipo      | forma                 | audiencia              | contenido                 | eval | subida | creado          | actualizado     | autor');
recursos.filter((r) => r.origen === 'carga').sort((a, b) => String(a.creado || a._creadoDoc).localeCompare(String(b.creado || b._creadoDoc))).forEach((r) => {
  const forma = r.estructura ? 'guía ' + r.estructura : r.grupo ? `parte ${r.parte} de ${corto(r.grupo)}` : 'suelto';
  const cont = r.video ? 'video ' + (r.video.proveedor || '?') + (r.video.id || r.video.url ? '' : ' SIN ID')
    : r.archivo ? (r.archivo.mime || '?').split('/').pop().slice(0, 12) + (r.archivo.driveId ? ' en Drive' : ' SIN Drive')
    : r.estructura ? '—' : r.enlace ? 'enlace' : 'NADA';
  const e = ev[r.id];
  const s = (sub[r.id] || []).map((x) => `${x.estado} ${x._partes}/${x.partes}`).join(',') || '—';
  console.log([corto(r.id).padEnd(6), String(r.estado).padEnd(11), String(r.tipo).padEnd(9), forma.padEnd(21), JSON.stringify(r.audiencia || []).padEnd(22),
    cont.padEnd(25), (e ? (e.decision || 'sí') : 'no').padEnd(4), s.padEnd(6), hora(r.creado || r._creadoDoc).padEnd(15), hora(r.actualizado).padEnd(15), autor(r.autor)].join(' | '));
});
const huer = subidas.filter((s) => !recursos.find((r) => r.id === s.recurso));
console.log(`\nSubidas: ${subidas.length} (${subidas.map((s) => `${corto(s.id)}→${corto(s.recurso)} ${s.estado} ${s._partes}/${s.partes} ${hora(s.creado)}`).join('; ') || 'ninguna'})`);
if (huer.length) console.log(`  Subidas sin recurso: ${huer.length}`);
console.log(`Evaluaciones: ${evals.length}; sin recurso: ${evals.filter((e) => !recursos.find((r) => r.id === e.id)).length}`);

// Actividad del procesador y de la administración (conteos, sin objetivos ni detalles)
const hace = new Date(Date.now() - 48 * 3600e3).toISOString();
const aud = await desde('auditoria', 'fecha', hace);
const porAcc = {};
aud.forEach((a) => { const k = (a.actor === 'procesador' ? 'procesador' : 'persona') + ' · ' + a.accion; porAcc[k] = (porAcc[k] || 0) + 1; });
console.log(`\n== Bitácora últimas 48 h (${aud.length}) ==`);
Object.entries(porAcc).sort().forEach(([k, n]) => console.log(`  ${k}: ${n}`));
const ultimaProc = aud.filter((a) => a.actor === 'procesador').map((a) => a.fecha).sort().pop();
console.log(`  Última acción del procesador: ${hora(ultimaProc)}`);

// Padrón y cuentas: solo conteos
const padron = await todos('padron'), miembros = await todos('miembros');
const cuenta = (l, f) => l.reduce((o, x) => { const k = f(x); o[k] = (o[k] || 0) + 1; return o; }, {});
console.log('\n== Padrón (conteos) ==');
console.log('  ', JSON.stringify(cuenta(padron, (p) => `${p.rol}/${p.estado}/${p.uid ? 'con cuenta' : 'sin cuenta'}`)));
console.log('== Cuentas (conteos) ==');
console.log('  ', JSON.stringify(cuenta(miembros, (m) => `${m.rol}/${m.estado}`)));
const sinUid = padron.filter((p) => !p.uid && p.estado === 'activo' && miembros.some((m) => String(m.clave).toUpperCase() === String(p.clave).toUpperCase()));
console.log(`  Padrón activo sin uid pero con ficha (se reenviaría el enlace en cada ciclo): ${sinUid.length}`);

if (archivo) {
  writeFileSync(archivo, JSON.stringify({ proyecto, fecha: new Date().toISOString(), recursos, recursos_eval: evals, subidas }, null, 1));
  chmodSync(archivo, 0o600);
  console.log(`\nCopia de recursos, evaluaciones y subidas: ${recursos.length + evals.length + subidas.length} documentos guardada en ${archivo} (no la compartas).`);
}
