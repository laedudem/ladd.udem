// Comunidad LAED · Supervisión de prácticas (solo administrador propietario, solo consulta).
// Lee todos los registros de practicas/ (las reglas lo permiten solo al propietario), los semestres y sus
// responsables, las academias de cada profesor y los nombres del padrón. No cambia ningún registro;
// la única escritura posible es ligar a un semestre un registro creado antes de que existieran los semestres.
// Atraso: un registro «por revisar» con más de 5 días hábiles (lunes a viernes; sin días festivos) sin cotejar.
import { db, F, aviso } from './comun.js';
import { protegerPropietario } from './admin.js';

const $ = (id) => document.getElementById(id);
const PLAZO = 5;   // días hábiles para cotejar un registro nuevo (decisión de la coordinación, 29/12/2026)
const ESTADOS = { registrado: 'Por revisar', devuelta: 'Devuelto al alumno', en_seguimiento: 'En seguimiento', cerrada: 'Cerrado', no_valida: 'Evidencia no válida', retirada: 'Retirado por el alumno' };
const RESULTADOS = { respondio: 'El estudio respondió', entrevista: 'Entrevista', aceptada: 'Aceptado en prácticas', no_seleccionada: 'No seleccionado', sin_respuesta: 'Sin respuesta del estudio' };
const MEDIOS = { correo: 'Correo electrónico', plataforma: 'Plataforma o portal de empleo', formulario: 'Formulario del estudio o empresa', otro: 'Otro' };
let yo = null, regs = [], periodos = new Map(), porClave = new Map(), porUid = new Map(), perfiles = new Map(), academias = new Map(), filtroKpi = '';

protegerPropietario($('a-estado'), (user) => { yo = user; $('contenido').hidden = false; cargar(); }, () => { $('contenido').hidden = true; });

const ms = (f) => (f && f.toMillis ? f.toMillis() : f instanceof Date ? f.getTime() : typeof f === 'number' ? f : null);
const fecha = (f) => { const m = ms(f); return m ? new Date(m).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : ''; };
function diasHabiles(desde) {
  const m = ms(desde); if (!m) return 0;
  let n = 0; const d = new Date(m); d.setHours(0, 0, 0, 0); const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  while (d < hoy) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w !== 0 && w !== 6) n++; }
  return n;
}
const quien = (clave, r) => clave === r.matricula ? r.nombre + ' (alumno)' : (porClave.get(String(clave).toUpperCase()) || { nombre: 'Profesor ' + clave }).nombre;

async function cargar() {
  aviso($('a-estado'), 'Cargando registros…');
  try {
    const [pr, pe, mi, pa, pf, ac] = await Promise.all([
      F.getDocs(F.query(F.collection(db, 'practicas'), F.orderBy('actualizado', 'desc'), F.limit(1000))),
      F.getDocs(F.collection(db, 'periodos')),
      F.getDocs(F.query(F.collection(db, 'miembros'), F.where('rol', '==', 'profesor'))),
      F.getDocs(F.query(F.collection(db, 'padron'), F.where('rol', '==', 'profesor'))),
      F.getDocs(F.collection(db, 'perfiles_docentes')),
      F.getDocs(F.collection(db, 'academias'))
    ]);
    const nombres = new Map(pa.docs.map((d) => [d.id.toUpperCase(), d.data().nombre]));
    mi.docs.forEach((d) => {
      const x = d.data(), p = { uid: d.id, clave: x.clave, nombre: nombres.get(String(x.clave || '').toUpperCase()) || 'Clave ' + x.clave };
      porUid.set(d.id, p); porClave.set(String(x.clave || '').toUpperCase(), p);
    });
    periodos = new Map(pe.docs.map((d) => [d.id, { id: d.id, ...d.data() }]));
    perfiles = new Map(pf.docs.map((d) => [d.id, d.data()]));
    academias = new Map(ac.docs.map((d) => [d.id, d.data().nombre]));
    regs = pr.docs.map((d) => analizar({ id: d.id, ...d.data() }));
    filtros();
    pintar();
    aviso($('a-estado'), `${regs.length} registros de prácticas. Atraso = más de ${PLAZO} días hábiles sin cotejar.`, 'ok');
  } catch (e) {
    aviso($('a-estado'), 'No se pudieron cargar los registros. Revisa tu conexión y que tu cuenta sea la del administrador propietario.', 'error');
  }
}

function analizar(r) {
  const h = r.historial || [];
  const ultimoRegistro = [...h].reverse().find((x) => x.estado === 'registrado');
  r._v2 = r.v === 2;
  r._dias = r.estado === 'registrado' ? diasHabiles(ultimoRegistro ? ultimoRegistro.fecha : r.creado) : r.estado === 'devuelta' ? diasHabiles((h[h.length - 1] || {}).fecha) : 0;
  r._atrasado = r._v2 && r.estado === 'registrado' && r._dias > PLAZO;
  r._pendienteAlumno = r._v2 && r.estado === 'devuelta';
  const p = r.periodo ? periodos.get(r.periodo) : null;
  r._responsables = p ? p.responsables || [] : [];
  // Profesores relacionados: responsables del semestre y quienes actuaron en el historial.
  const actores = h.map((x) => porClave.get(String(x.por).toUpperCase())).filter(Boolean).map((x) => x.uid);
  r._profes = [...new Set([...r._responsables, ...actores])];
  r._academias = [...new Set(r._profes.flatMap((u) => (perfiles.get(u) || {}).academias || []))];
  r._ultimo = h[h.length - 1] || null;
  return r;
}

function filtros() {
  const llenar = (sel, ops) => { const v = $(sel).value; $(sel).replaceChildren(new Option(sel === 'f-academia' ? 'Todas' : 'Todos', ''), ...ops); $(sel).value = v; };
  llenar('f-periodo', [...[...periodos.values()].sort((a, b) => b.inicio.localeCompare(a.inicio)).map((p) => new Option(p.nombre, p.id)), new Option('Sin semestre (registros anteriores)', '_sin')]);
  llenar('f-profesor', [...porUid.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((p) => new Option(p.nombre, p.uid)));
  llenar('f-academia', [...academias.entries()].map(([id, n]) => new Option(n, id)));
  llenar('f-estado', [...Object.entries(ESTADOS).map(([k, v]) => new Option(v, k)), new Option(`Atrasados (más de ${PLAZO} días hábiles)`, '_atrasado')]);
}

function lista() {
  const per = $('f-periodo').value, pro = $('f-profesor').value, aca = $('f-academia').value, est = filtroKpi || $('f-estado').value;
  const alu = $('f-alumno').value.trim().toLowerCase(), emp = $('f-empresa').value.trim().toLowerCase();
  return regs.filter((r) => {
    if (per === '_sin' ? r.periodo : per && r.periodo !== per) return false;
    if (pro && !r._profes.includes(pro)) return false;
    if (aca && !r._academias.includes(aca)) return false;
    if (est === '_atrasado' ? !r._atrasado : est === '_pendiente' ? !r._pendienteAlumno : est === '_sinperiodo' ? !!r.periodo : est && r.estado !== est) return false;
    if (alu && !`${r.nombre} ${r.correo}`.toLowerCase().includes(alu)) return false;
    if (emp && !`${r.empresa || r.estudio_nombre || ''} ${r.puesto || ''}`.toLowerCase().includes(emp)) return false;
    return true;
  });
}

function pintar() {
  const base = regs.filter((r) => r._v2);
  const k = [
    ['', base.length, 'Registros'], ['registrado', base.filter((r) => r.estado === 'registrado').length, 'Por revisar'],
    ['_atrasado', base.filter((r) => r._atrasado).length, `Atrasados (+${PLAZO} días hábiles)`, true],
    ['_pendiente', base.filter((r) => r._pendienteAlumno).length, 'Pendientes del alumno'],
    ['en_seguimiento', base.filter((r) => r.estado === 'en_seguimiento').length, 'En seguimiento'],
    ['cerrada', base.filter((r) => r.estado === 'cerrada').length, 'Cerrados'],
    ['_sinperiodo', regs.filter((r) => !r.periodo).length, 'Sin semestre']
  ];
  $('kpis').replaceChildren(...k.map(([id, n, t, alerta]) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(filtroKpi === id && id !== ''));
    const nb = document.createElement('b'); nb.textContent = n; if (alerta && n) nb.className = 'alerta';
    const s = document.createElement('span'); s.textContent = t; b.append(nb, s);
    b.addEventListener('click', () => { filtroKpi = filtroKpi === id ? '' : id; $('f-estado').value = ''; pintar(); });
    return b;
  }));
  const l = lista();
  $('conteo').textContent = `${l.length} de ${regs.length} registros`;
  $('lista').replaceChildren(...(l.length ? l.map(fila) : [Object.assign(document.createElement('p'), { className: 'c-ayuda', textContent: 'Ningún registro coincide con estos filtros.' })]));
  tablaResponsables();
}

function fila(r) {
  const li = document.createElement('li'); li.className = 'a-fila';
  const cab = document.createElement('div'); cab.className = 's-cab';
  const n = document.createElement('span'); n.className = 's-nombre'; n.textContent = `${r.nombre} · ${r.semestre}.º semestre`;
  const e = document.createElement('span'); e.className = 's-estado'; e.dataset.estado = r.estado;
  e.textContent = r._v2 ? (ESTADOS[r.estado] || r.estado) + (r.estado === 'cerrada' && r.resultado ? ': ' + RESULTADOS[r.resultado] : '') : 'Formato anterior';
  cab.append(n, e);
  const m = document.createElement('div'); m.className = 's-meta';
  const per = r.periodo ? (periodos.get(r.periodo) || { nombre: r.periodo }).nombre : 'Sin semestre';
  m.textContent = [r._v2 ? (r.modalidad === 'convenio' ? 'Convenio LAED' : 'Aplicación externa') : '', (r.empresa || r.estudio_nombre || '') + (r.puesto ? ' · ' + r.puesto : ''),
    per, 'Responsables: ' + (r._responsables.map((u) => (porUid.get(u) || { nombre: '?' }).nombre).join(', ') || 'ninguno')].filter(Boolean).join(' · ');
  const u = document.createElement('div'); u.className = 'c-ayuda';
  u.textContent = r._ultimo ? `Último movimiento: ${ESTADOS[r._ultimo.estado] || r._ultimo.estado} · ${quien(r._ultimo.por, r)} · ${fecha(r._ultimo.fecha)}` : '';
  li.append(cab, m, u);
  if (r._atrasado) { const a = document.createElement('p'); a.className = 'a-alerta'; a.textContent = `Sin cotejar desde hace ${r._dias} días hábiles: el profesor responsable debe revisarlo.`; li.append(a); }
  if (r._pendienteAlumno) { const a = document.createElement('p'); a.className = 'c-ayuda'; a.textContent = `Devuelto al alumno hace ${r._dias} días hábiles: falta que lo complete.`; li.append(a); }
  const b = document.createElement('button'); b.type = 'button'; b.className = 'c-btn sec'; b.textContent = 'Ver detalle y evidencia';
  b.addEventListener('click', () => detalle(r));
  const c = document.createElement('div'); c.className = 'c-fila'; c.append(b); li.append(c);
  return li;
}

function tablaResponsables() {
  const t = $('responsables');
  const cab = document.createElement('tr');
  ['Semestre', 'Responsables actuales', 'Cambios de responsables', 'Registros', 'Por revisar', 'Atrasados'].forEach((x) => { const th = document.createElement('th'); th.textContent = x; cab.append(th); });
  const filas = [...periodos.values()].sort((a, b) => b.inicio.localeCompare(a.inicio)).map((p) => {
    const tr = document.createElement('tr');
    const rs = regs.filter((r) => r.periodo === p.id);
    const anteriores = [...new Set((p.historial || []).flatMap((h) => h.responsables || []))].filter((u) => !(p.responsables || []).includes(u));
    [p.nombre, ((p.responsables || []).map((u) => (porUid.get(u) || { nombre: '?' }).nombre).join(', ') || 'ninguno') + (anteriores.length ? ' · antes: ' + anteriores.map((u) => (porUid.get(u) || { nombre: '?' }).nombre).join(', ') : ''),
      Math.max(0, (p.historial || []).length - 1), rs.length, rs.filter((r) => r.estado === 'registrado').length, rs.filter((r) => r._atrasado).length]
      .forEach((x) => { const td = document.createElement('td'); td.textContent = x; tr.append(td); });
    return tr;
  });
  t.replaceChildren(cab, ...filas);
}

/* ── Detalle (solo lectura) ── */
function detalle(r) {
  const box = $('dt-cuerpo'); box.replaceChildren();
  const x = document.createElement('button'); x.type = 'button'; x.className = 'a-x'; x.setAttribute('aria-label', 'Cerrar'); x.textContent = '×';
  x.addEventListener('click', () => $('detalle').close());
  const h = document.createElement('h2'); h.id = 'dt-titulo'; h.textContent = r.nombre;
  const dl = document.createElement('dl'); dl.className = 'h-datos';
  const dato = (k, v) => { if (!v && v !== 0) return; const d = document.createElement('div'); const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; d.append(dt, dd); dl.append(d); };
  dato('Correo UDEM', r.correo); dato('Semestre de la carrera', r.semestre ? r.semestre + '.º' : '');
  dato('Modalidad', r._v2 ? (r.modalidad === 'convenio' ? 'Convenio LAED · escribió y no tuvo respuesta' : 'Aplicación externa') : 'Formato anterior');
  dato(r.modalidad === 'convenio' ? 'Estudio' : 'Empresa', r.empresa || r.estudio_nombre); dato('Puesto o vacante', r.puesto); dato('Enlace de la vacante', r.vacante_url);
  dato(r.modalidad === 'convenio' ? 'Escribió a' : 'Aplicó en', r.contacto); dato('Medio', MEDIOS[r.medio]); dato('Fecha de envío', r.fecha_envio ? fecha(r.fecha_envio).split(',')[0] : '');
  dato('Portafolio', r.portafolio); dato('Semestre de prácticas', r.periodo ? (periodos.get(r.periodo) || { nombre: r.periodo }).nombre : 'Sin semestre');
  dato('Estado', (ESTADOS[r.estado] || r.estado) + (r.resultado ? ': ' + RESULTADOS[r.resultado] : '')); dato('Cotejó', r.revisor ? quien(r.revisor, r) : '');
  const ev = document.createElement('div'); ev.className = 'c-fila';
  (r.evidencias || []).forEach((eid, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'c-btn sec'; b.textContent = 'Evidencia ' + (i + 1);
    b.addEventListener('click', () => verEvidencia(r, eid, visor)); ev.append(b);
  });
  const visor = document.createElement('div'); visor.className = 'a-ev';
  const ht = document.createElement('p'); ht.className = 'c-eye'; ht.textContent = 'Historial completo (quién hizo cada cambio y cuándo)';
  const ol = document.createElement('ol'); ol.className = 'h-eventos';
  (r.historial || []).forEach((x) => {
    const it = document.createElement('li');
    const t = document.createElement('span'); t.className = 'h-ev'; t.textContent = `${ESTADOS[x.estado] || x.estado} · ${quien(x.por, r)} · ${fecha(x.fecha)}`;
    it.append(t);
    if (x.nota) { const n = document.createElement('span'); n.className = 'h-det'; n.textContent = x.nota; it.append(n); }
    ol.append(it);
  });
  box.append(x, h, dl, ev, visor, ht, ol);
  if (!r.periodo && r._v2) box.append(ligar(r));
  $('detalle').showModal();
}

async function verEvidencia(r, eid, visor) {
  visor.textContent = 'Cargando evidencia…';
  try {
    const d = await F.getDoc(F.doc(db, 'practicas', r.id, 'evidencias', eid));
    const x = d.exists() ? d.data() : null;
    if (!x || !/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(x.datos || '')) { visor.textContent = 'No se encontró la evidencia.'; return; }
    visor.replaceChildren();
    if (x.tipo === 'imagen') { const img = document.createElement('img'); img.src = x.datos; img.alt = 'Evidencia: ' + x.nombre; visor.append(img); return; }
    const blob = await (await fetch(x.datos)).blob();
    const a = document.createElement('a'); a.className = 'c-btn sec'; a.href = URL.createObjectURL(blob); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Abrir PDF: ' + x.nombre; visor.append(a);
  } catch (e) { visor.textContent = 'No se pudo cargar la evidencia.'; }
}

// Registros de antes de los semestres: el propietario los liga una vez a un semestre (con bitácora). No cambia nada más.
function ligar(r) {
  const box = document.createElement('div'); box.className = 'c-fila';
  const sel = document.createElement('select'); sel.className = 'c-auto'; sel.setAttribute('aria-label', 'Semestre');
  [...periodos.values()].forEach((p) => sel.add(new Option(p.nombre, p.id)));
  const b = document.createElement('button'); b.type = 'button'; b.className = 'c-btn'; b.textContent = 'Ligar a este semestre';
  const msg = document.createElement('p'); msg.className = 'c-aviso'; msg.hidden = true;
  b.addEventListener('click', async () => {
    if (!sel.value || !confirm('Ligar este registro al semestre elegido. Sus responsables podrán verlo y atenderlo. No se puede deshacer. ¿Continuar?')) return;
    if (window.LAEDPruebaSoloLectura) { aviso(msg, 'Vista de prueba: no se guardó nada.', 'ok'); return; }
    try {
      const id = 'acc_' + crypto.randomUUID().replace(/-/g, '').slice(0, 24);
      const lote = F.writeBatch(db);
      lote.set(F.doc(db, 'auditoria', id), { accion: 'asignar_periodo', actor: yo.uid, objetivo: 'practicas/' + r.id, detalle: 'Registro anterior ligado a ' + sel.value + '.', fecha: F.serverTimestamp() });
      lote.update(F.doc(db, 'practicas', r.id), { periodo: sel.value, ultimaAccion: id });
      await lote.commit();
      $('detalle').close(); cargar();
    } catch (e) { aviso(msg, 'No se pudo ligar. Revisa tu conexión.', 'error'); }
  });
  const t = document.createElement('p'); t.className = 'c-ayuda'; t.textContent = 'Este registro se creó antes de que existieran los semestres y ningún profesor lo ve todavía.';
  box.append(sel, b);
  const w = document.createElement('div'); w.append(t, box, msg); return w;
}

['f-periodo', 'f-profesor', 'f-academia', 'f-estado'].forEach((id) => $(id).addEventListener('change', () => { if (id === 'f-estado') filtroKpi = ''; pintar(); }));
['f-alumno', 'f-empresa'].forEach((id) => $(id).addEventListener('input', pintar));
