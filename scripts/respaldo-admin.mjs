#!/usr/bin/env node
/* Respaldo administrativo de Comunidad LAED (29/12/2026).
 *
 * Firestore sigue siendo la fuente operativa. Este script solo hace una copia de la información
 * administrativa para guardarla CIFRADA en la rama «respaldo-admin» del repositorio (que es público)
 * y, si algún día hace falta, recuperarla.
 *
 *   node scripts/respaldo-admin.mjs exportar  <proyecto> <archivo.json>
 *   node scripts/respaldo-admin.mjs restaurar <proyecto> <archivo.json> [--aplicar] [--sobrescribir]
 *
 * Autenticación: ACCESS_TOKEN (GitHub Actions sin llaves, o `gcloud auth print-access-token` en Cloud Shell),
 * o FIRESTORE_EMULATOR_HOST para las pruebas en el emulador.
 *
 * Qué entra (lista cerrada; cualquier otro campo se descarta):
 *   profesores y colaboradores (padrón y ficha: rol, permiso, estado; sin datos de inicio de sesión),
 *   academias, perfiles docentes (academias y liderazgo), semestres con su historial de responsables,
 *   semestre en curso, contactos de estudios con convenio y catálogos administrativos.
 * Qué no entra nunca: alumnos y ExLAED, solicitudes, registros de prácticas y evidencias, bitácora,
 *   contraseñas (Firebase no las expone), tokens ni configuración del procesador.
 *
 * Restaurar: primero muestra qué haría (simulacro). Con --aplicar crea lo que falta; con --sobrescribir
 * además actualiza lo que cambió. Nunca borra. No toca las cuentas (miembros): sirven solo para
 * reasignar los uid por clave de profesor, porque si las cuentas se recrean, Firebase les da uid nuevos.
 * Los profesores del padrón se restauran sin «invitar», para no enviar correos.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';

const [accion, proyecto, archivo, ...banderas] = process.argv.slice(2);
const APLICAR = banderas.includes('--aplicar'), SOBRESCRIBIR = banderas.includes('--sobrescribir');
if (!['exportar', 'restaurar'].includes(accion) || !/^[a-z0-9-]{3,40}$/.test(proyecto || '') || !archivo) {
  console.error('Uso: respaldo-admin.mjs exportar|restaurar <proyecto> <archivo.json> [--aplicar] [--sobrescribir]'); process.exit(2);
}
const EMU = process.env.FIRESTORE_EMULATOR_HOST;
const TOKEN = EMU ? 'owner' : process.env.ACCESS_TOKEN;
if (!TOKEN) { console.error('Falta ACCESS_TOKEN.'); process.exit(2); }
const RAIZ = `projects/${proyecto}/databases/(default)/documents`;
const BASE = `${EMU ? 'http://' + EMU : 'https://firestore.googleapis.com'}/v1/${RAIZ}`;
const H = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };

async function api(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: H, signal: AbortSignal.timeout(60000) });
  const t = await r.text();
  if (r.status === 404 && !opt.method) return null;
  if (!r.ok) throw new Error(`Firestore HTTP ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
}

/* ── Qué se respalda (lista cerrada) ── */
const T = ['actualizado', 'actualizadoPor'];
const PLAN = [
  { col: 'padron', donde: ['rol', 'profesor'], campos: ['clave', 'nombre', 'correo', 'cargo', 'rol', 'nivel', 'estado', 'origen', 'altaPor', 'creado', ...T] },
  { col: 'miembros', donde: ['rol', 'profesor'], campos: ['clave', 'rol', 'admin', 'estado'], soloReferencia: true },
  { col: 'academias', campos: ['nombre', 'activa', 'orden', ...T] },
  { col: 'perfiles_docentes', campos: ['academias', 'lider', ...T] },
  { col: 'periodos', campos: ['nombre', 'responsable', 'ultimaAsignacion', 'migradoA', 'responsables', 'historial', 'inicio', 'fin', ...T],
    sub: { col: 'asignaciones', campos: ['uid', 'anterior', 'asignado', 'asignadoPor', 'origen'] } },
  { doc: 'sistema/periodo_practicas', campos: ['id', ...T] },
  { grupo: 'estudios_privado', sub: { col: 'contactos', campos: ['estudio_id', 'estudio_nombre', 'nombre', 'correo', 'cargo', 'telefono', 'otros', 'estado', 'relacion', 'creado', 'creadoPor', ...T] } },
  { col: 'festivales_catalogo', campos: ['num', 'n', 'co', 'ci', 'cat', 'tags', 'lv', 'status', 'dl', 'month', 'fee', 'st', 'url', 'note',
    'edicion', 'deadline', 'fuente', 'verificado', 'estado', 'creado', 'creadoPor', ...T] },
  { col: 'catalogos', ids: ['estudios', 'practicas-curadas', 'vacantes-curadas', 'biblioteca', 'referencias'], campos: ['audiencia', 'datos', 'huella', 'bytes', 'archivo', 'version', 'actualizado'] },
];
// Defensa adicional: si un campo con estos nombres llegara a la lista, el respaldo se detiene.
const PROHIBIDO = /pass|contrase|token|secret|llave|smtp|credencial|evidencia|datos_privados/i;

/* ── Valores de Firestore ↔ JSON ── */
function deValor(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return { $int: String(v.integerValue) };
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return { $ts: v.timestampValue };
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(deValor);
  if ('mapValue' in v) return deCampos(v.mapValue.fields || {});
  throw new Error('Tipo de valor no previsto en el respaldo: ' + Object.keys(v)[0]);
}
function deCampos(f) { return Object.fromEntries(Object.keys(f).sort().map((k) => [k, deValor(f[k])])); }
function aValor(x) {
  if (x === null) return { nullValue: null };
  if (typeof x === 'string') return { stringValue: x };
  if (typeof x === 'boolean') return { booleanValue: x };
  if (typeof x === 'number') return { doubleValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(aValor) } };
  if (x.$int !== undefined) return { integerValue: x.$int };
  if (x.$ts !== undefined) return { timestampValue: x.$ts };
  return { mapValue: { fields: aCampos(x) } };
}
function aCampos(o) { return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, aValor(v)])); }
const filtrar = (campos, lista) => Object.fromEntries(Object.entries(campos).filter(([k]) => lista.includes(k)));

/* ── Lectura ── */
async function listar(ruta, showMissing = false) {
  const out = []; let token = '';
  do {
    const r = await api(`${BASE}/${ruta}?pageSize=300${showMissing ? '&showMissing=true' : ''}${token ? '&pageToken=' + encodeURIComponent(token) : ''}`);
    (r && r.documents || []).forEach((d) => out.push(d)); token = r && r.nextPageToken || '';
  } while (token);
  return out;
}
async function consultar(col, [campo, valor]) {
  const r = await api(`${BASE}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }],
    where: { fieldFilter: { field: { fieldPath: campo }, op: 'EQUAL', value: { stringValue: valor } } } } }) });
  return (r || []).filter((x) => x.document).map((x) => x.document);
}
const rutaDe = (name) => name.slice(name.indexOf('/documents/') + '/documents/'.length);

async function exportar() {
  const docs = {};
  const guardar = (d, campos) => { docs[rutaDe(d.name)] = filtrar(deCampos(d.fields || {}), campos); };
  for (const p of PLAN) {
    if (p.doc) { const d = await api(`${BASE}/${p.doc}`); if (d) guardar(d, p.campos); continue; }
    if (p.grupo) {
      // Los documentos de estudios_privado no existen por sí mismos: solo tienen la subcolección de contactos.
      for (const padre of await listar(p.grupo, true)) for (const d of await listar(rutaDe(padre.name) + '/' + p.sub.col)) guardar(d, p.sub.campos);
      continue;
    }
    const lista = p.donde ? await consultar(p.col, p.donde) : p.ids ? (await Promise.all(p.ids.map((id) => api(`${BASE}/${p.col}/${id}`)))).filter(Boolean) : await listar(p.col);
    for (const d of lista) {
      guardar(d, p.campos);
      if (p.sub) for (const s of await listar(rutaDe(d.name) + '/' + p.sub.col)) guardar(s, p.sub.campos);
    }
  }
  for (const [ruta, campos] of Object.entries(docs)) for (const k of Object.keys(campos)) if (PROHIBIDO.test(k)) throw new Error(`Campo no permitido en ${ruta}: ${k}`);
  const ordenado = Object.fromEntries(Object.keys(docs).sort().map((k) => [k, docs[k]]));
  const contenido = JSON.stringify(ordenado);
  const cuerpo = { formato: 'laed-respaldo-admin/1', proyecto, generado: new Date().toISOString(),
    huella: createHash('sha256').update(contenido).digest('hex'), documentos: ordenado };
  writeFileSync(archivo, JSON.stringify(cuerpo, null, 1));
  // Solo conteos: ningún dato sale en los registros de GitHub Actions.
  const cuenta = {}; Object.keys(ordenado).forEach((r) => { const c = r.split('/').filter((_, i) => i % 2 === 0).join('/'); cuenta[c] = (cuenta[c] || 0) + 1; });
  console.log(`Respaldo de ${proyecto}: ${Object.keys(ordenado).length} documentos · ` + Object.entries(cuenta).map(([c, n]) => `${c} ${n}`).join(' · '));
  console.log('huella ' + cuerpo.huella);
}

/* ── Restauración ── */
async function restaurar() {
  const r = JSON.parse(readFileSync(archivo, 'utf8'));
  if (r.formato !== 'laed-respaldo-admin/1') throw new Error('El archivo no es un respaldo administrativo de Comunidad LAED.');
  const docs = r.documentos;
  if (createHash('sha256').update(JSON.stringify(docs)).digest('hex') !== r.huella) throw new Error('La huella no coincide: el archivo está dañado o fue modificado.');
  // uid del respaldo → uid actual, por clave de profesor.
  const actuales = new Map((await consultar('miembros', ['rol', 'profesor'])).map((d) => [deCampos(d.fields).clave, rutaDe(d.name).split('/')[1]]));
  const mapa = new Map(), sinCuenta = [];
  for (const [ruta, m] of Object.entries(docs)) if (ruta.startsWith('miembros/')) {
    const viejo = ruta.split('/')[1], nuevo = actuales.get(m.clave);
    if (nuevo) mapa.set(viejo, nuevo); else sinCuenta.push(m.clave);
  }
  const reasignar = (x) => typeof x === 'string' ? (mapa.get(x) || x) : Array.isArray(x) ? x.map(reasignar)
    : x && typeof x === 'object' && x.$ts === undefined && x.$int === undefined ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, reasignar(v)])) : x;
  const viejos = new Set([...Object.keys(docs).filter((k) => k.startsWith('miembros/')).map((k) => k.split('/')[1])]);
  const plan = { crear: [], actualizar: [], igual: 0, omitidos: [] };
  for (const [ruta0, campos0] of Object.entries(docs)) {
    if (ruta0.startsWith('miembros/')) continue;                                    // las cuentas nunca se escriben desde un respaldo
    const partes = ruta0.split('/');
    if (partes[0] === 'perfiles_docentes' && !mapa.has(partes[1])) { plan.omitidos.push(ruta0 + ' (el profesor no tiene cuenta)'); continue; }
    if (partes[0] === 'periodos' && partes.length === 2 && campos0.responsable && viejos.has(campos0.responsable) && !mapa.has(campos0.responsable)) {
      plan.omitidos.push(ruta0 + ' (su responsable no tiene cuenta)'); continue;
    }
    const ruta = partes.map((p, i) => i % 2 === 1 ? (mapa.get(p) || p) : p).join('/');
    const campos = reasignar(campos0);
    const hoy = await api(`${BASE}/${ruta}`);
    if (!hoy) plan.crear.push([ruta, campos]);
    else if (JSON.stringify(filtrar(deCampos(hoy.fields || {}), Object.keys(campos))) !== JSON.stringify(Object.fromEntries(Object.keys(campos).sort().map((k) => [k, campos[k]])))) plan.actualizar.push([ruta, campos]);
    else plan.igual++;
  }
  console.log(`Respaldo del ${r.generado} (${r.proyecto}) → ${proyecto}`);
  console.log(`  por crear: ${plan.crear.length} · distintos: ${plan.actualizar.length} · iguales: ${plan.igual} · omitidos: ${plan.omitidos.length}`);
  plan.crear.forEach(([k]) => console.log('  + ' + k));
  plan.actualizar.forEach(([k]) => console.log('  ~ ' + k + (SOBRESCRIBIR ? '' : ' (no se cambia sin --sobrescribir)')));
  plan.omitidos.forEach((k) => console.log('  - ' + k));
  if (sinCuenta.length) console.log(`  Profesores del respaldo sin cuenta en ${proyecto} (claves): ${sinCuenta.join(', ')}. Dalos de alta en Cuentas y vuelve a restaurar.`);
  if (!APLICAR) { console.log('Simulacro: no se escribió nada. Para aplicar, agrega --aplicar.'); return; }
  const escribir = [...plan.crear.map(([k, c]) => [k, c, false]), ...(SOBRESCRIBIR ? plan.actualizar.map(([k, c]) => [k, c, true]) : [])];
  for (let i = 0; i < escribir.length; i += 400) {
    const writes = escribir.slice(i, i + 400).map(([k, c, existe]) => ({ update: { name: `${RAIZ}/${k}`, fields: aCampos(c) },
      ...(existe ? { updateMask: { fieldPaths: Object.keys(c).map((f) => '`' + f + '`') } } : { currentDocument: { exists: false } }) }));
    await api(`${BASE}:commit`, { method: 'POST', body: JSON.stringify({ writes }) });
  }
  const id = 'acc_' + randomBytes(12).toString('hex');
  await api(`${BASE}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{ update: { name: `${RAIZ}/auditoria/${id}`, fields: aCampos({
    accion: 'restaurar_respaldo', actor: 'respaldo', objetivo: 'respaldo/' + r.generado.slice(0, 10),
    detalle: `Respaldo del ${r.generado.slice(0, 10)}: ${plan.crear.length} creados, ${SOBRESCRIBIR ? plan.actualizar.length : 0} actualizados, ${plan.omitidos.length} omitidos.` }) },
    updateTransforms: [{ fieldPath: 'fecha', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }) });
  console.log(`Aplicado: ${escribir.length} documentos escritos. Queda en la bitácora (restaurar_respaldo).`);
}

try { await (accion === 'exportar' ? exportar() : restaurar()); }
catch (e) { console.error('ERROR: ' + e.message); process.exit(1); }
