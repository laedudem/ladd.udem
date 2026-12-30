/* ─────────────────────────────────────────────────────────────
   LAED · RUTA DE FESTIVALES (festivales.js)
   Módulo de Comunidad LAED integrado desde laedudem/festivales_LAED.

   - Acceso: alumnos, ExLAED y profesores con sesión (LAEDAuth.guard).
   - Lo personal se guarda en Firestore, en festivales/{uid}: solo la persona
     dueña lo lee y lo escribe (reglas). En demostración y en la simulación de
     rol vive solo en esta pestaña.
   - Versión 2 del avance (v: 2):
       proyectos[]      cada cortometraje con sus datos y sus 30 materiales
       activo           proyecto que se está trabajando
       postulaciones[]  una por festival y proyecto, con estado, fechas, costo,
                        requisito de estreno, notas e historial de estados
       preferencias     región y costo para las recomendaciones
       favoritos        estrellas del calendario
     Los campos «proyecto» y «checks» reflejan el proyecto activo (compatibilidad).
     Lo de la versión 1 (un proyecto, «propios» y «ruta») se convierte una vez.
   - Si en este navegador hay avance de la guía original, se importa una vez.
   - El calendario se lee de Firestore (festivales_catalogo, solo lo publicado),
     que el administrador mantiene en Administración › Festivales. Si aún no hay
     nada publicado, o en la demostración, se usa el calendario base.
   - Las recomendaciones aplican la «Tabla de priorización» y las fases de la
     guía (secciones 04 y 06) solo con los datos del calendario.
   - Sin manejadores en línea (CSP): todo con delegación de eventos.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var D = window.LAEDFestivalesDatos, FESTS = D.festivales, CHECKS = D.checks, ALIAS = D.alias || {}, ORIGEN = 'base';
  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function limpio(s, max) { return String(s || '').replace(/[<>{}\\]/g, '').trim().slice(0, max); }
  var reducido = function () { return matchMedia('(prefers-reduced-motion: reduce)').matches; };

  /* Valores y colores del original */
  var TECNICAS = ['2D', '3D', 'Stop Motion', 'Experimental', 'Mixta', 'Motion Design', 'VFX', 'Realtime'];
  var ESTADOS_CORTO = { 'en-produccion': 'En producción', 'en-postproduccion': 'En post-producción', listo: 'Listo para inscribir', 'en-ruta': 'En ruta de festivales', cerrada: 'Ruta cerrada' };
  var FILTROS = [['todo', 'Todos', '#7c3aed'], ['2D', '2D', '#7c3aed'], ['3D', '3D', '#2563eb'], ['Experimental', 'Experimental', '#f43f5e'], ['Arte Digital', 'Arte Digital', '#f59e0b'],
    ['Videojuegos', 'Videojuegos', '#10b981'], ['Estudiantil', 'Estudiantil', '#34d399'], ['Latinoamérica', 'LATAM', '#60a5fa'], ['México', 'México', '#fb7185']];
  var LV = { S: '#f43f5e', A: '#f59e0b', B: '#60a5fa', C: '#a78bfa' };
  var LV_BG = { S: 'rgba(244,63,94,.1)', A: 'rgba(245,158,11,.1)', B: 'rgba(37,99,235,.1)', C: 'rgba(109,40,217,.1)' };
  var LV_TXT = { S: 'Nivel S · máximo prestigio internacional', A: 'Nivel A · prestigio alto', B: 'Nivel B · buena visibilidad', C: 'Nivel C · primeras selecciones' };
  var TAG_C = { '2D': ['rgba(109,40,217,.2)', '#a78bfa'], '3D': ['rgba(37,99,235,.2)', '#60a5fa'], 'Experimental': ['rgba(244,63,94,.2)', '#fb7185'], 'Arte Digital': ['rgba(245,158,11,.2)', '#fbbf24'],
    'Videojuegos': ['rgba(16,185,129,.2)', '#34d399'], 'Estudiantil': ['rgba(16,185,129,.14)', '#34d399'], 'Latinoamérica': ['rgba(96,165,250,.14)', '#60a5fa'], 'México': ['rgba(244,63,94,.14)', '#fb7185'] };
  var ST = { open: ['Sin fecha fija', 'fx-st-open'], check: ['Ver convocatoria', 'fx-st-check'], confirmada: ['Fecha confirmada', 'fx-st-conf'] };
  var MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  /* Postulaciones: estados inspirados en los de las plataformas de inscripción (en consideración,
     seleccionada, finalista, premiada, no seleccionada, retirada) */
  var EST = {
    planeada: ['Por inscribir', '#60a5fa'], inscrita: ['Inscrita', '#fbbf24'], seleccionada: ['Selección oficial', '#34d399'],
    finalista: ['Finalista', '#a78bfa'], premiada: ['Premiada', '#f59e0b'], no_seleccionada: ['No seleccionada', '#8f8fae'], retirada: ['Retirada', '#6b6b8a']
  };
  var EST_ORDEN = ['planeada', 'inscrita', 'seleccionada', 'finalista', 'premiada', 'no_seleccionada', 'retirada'];
  var LOGRO = ['seleccionada', 'finalista', 'premiada'];
  var ESTRENO = { '': 'No pide estreno / no sé', mundial: 'Estreno mundial', internacional: 'Estreno internacional', nacional: 'Estreno nacional', regional: 'Estreno regional', requerido: 'Pide estreno (sin especificar)' };
  var PLATAF = { '': '—', filmfreeway: 'FilmFreeway', festhome: 'Festhome', shortfilmdepot: 'ShortFilmDepot', clickforfestivals: 'Click for Festivals', sitio: 'Sitio del festival', correo: 'Correo', otra: 'Otra' };
  var PRESUPUESTO_GUIA = [150, 200];   // USD por proyecto, sección 06 «Presupuesto»

  /* ── Fechas ── */
  function hoy() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function esIso(v) { return /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v || ''); }
  function fecha(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? (+m[3]) + ' ' + MES_CORTO[+m[2] - 1] + ' ' + m[1] : ''; }
  function dias(iso) { return Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(hoy() + 'T00:00:00Z')) / 864e5); }
  function cuenta(n) { return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n > 0 ? 'en ' + n + ' días' : n === -1 ? 'venció ayer' : 'venció hace ' + (-n) + ' días'; }
  function plataforma(f) { return f.cat === 'Plataforma'; }
  function festival(id) { for (var i = 0; i < FESTS.length; i++) if (FESTS[i].id === id) return FESTS[i]; return null; }
  function nuevoId(pre) { return pre + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ── Estado personal ── */
  function proyectoVacio(id) { return { id: id || 'p1', nombre: '', tecnica: '2D', duracion: '', idioma: 'Español / Spanish', estado: 'en-produccion', checks: [] }; }
  function vacio() { return { v: 2, proyectos: [proyectoVacio()], activo: 'p1', postulaciones: [], favoritos: [], preferencias: { region: 'todas', presupuesto: 'cualquiera' } }; }
  var E = vacio(), S = null, listo = false;
  var V = { vista: 'grid', filtros: [], rutaAbierta: false, pf: '', pver: 'activo' };
  function act() { for (var i = 0; i < E.proyectos.length; i++) if (E.proyectos[i].id === E.activo) return E.proyectos[i]; return E.proyectos[0]; }
  function delProyecto(pid) { return E.postulaciones.filter(function (x) { return x.proyecto === pid; }); }
  function postDe(fid, pid) { pid = pid || E.activo; for (var i = 0; i < E.postulaciones.length; i++) { var x = E.postulaciones[i]; if (x.festival === fid && x.proyecto === pid) return x; } return null; }
  function enRuta() { return delProyecto(E.activo).filter(function (x) { return x.festival && x.estado !== 'retirada'; }); }

  /* ── Guardado: Firestore (festivales/{uid}) o, en demostración/prueba, solo esta pestaña ── */
  var Store = {
    fb: null, ref: null,
    iniciar: function (s) {
      if (s.demo) {
        try { var x = JSON.parse(sessionStorage.getItem('laed-festivales-demo') || 'null'); return Promise.resolve(x); } catch (e) { return Promise.resolve(null); }
      }
      return LAEDAuth.firebase().then(function (fb) {
        Store.fb = fb; Store.ref = fb.fs.doc(fb.db, 'festivales', s.uid);
        return fb.fs.getDoc(Store.ref).then(function (d) { return d.exists() ? d.data() : null; });
      });
    },
    guardar: function (x) {
      var a = act();
      var d = { v: 2, proyecto: { nombre: a.nombre, tecnica: a.tecnica, duracion: a.duracion, idioma: a.idioma, estado: a.estado }, checks: a.checks.slice(),
        propios: [], ruta: [], favoritos: x.favoritos, proyectos: x.proyectos, activo: x.activo, postulaciones: x.postulaciones, preferencias: x.preferencias };
      if (S.demo) { try { sessionStorage.setItem('laed-festivales-demo', JSON.stringify(d)); } catch (e) {} return Promise.resolve(); }
      d.actualizado = Store.fb.fs.serverTimestamp();
      return Store.fb.fs.setDoc(Store.ref, d);
    }
  };
  /* ── Calendario: lo publicado en Firestore o, si no hay, el calendario base ── */
  function cargarCatalogo(s) {
    if (s.demo) return Promise.resolve();
    return LAEDAuth.firebase().then(function (fb) {
      var q = fb.fs.query(fb.fs.collection(fb.db, 'festivales_catalogo'), fb.fs.where('estado', '==', 'publicado'));
      return fb.fs.getDocs(q).then(function (r) {
        if (r.empty) return;
        FESTS = r.docs.map(function (d) {
          var x = d.data();
          return { id: x.num, n: x.n, co: x.co, ci: x.ci, cat: x.cat, tags: x.tags || [], lv: x.lv, status: x.status, dl: x.dl, month: x.month,
            fee: x.fee, st: !!x.st, url: x.url || '', note: x.note || '', edicion: x.edicion || '', deadline: x.deadline || '', fuente: x.fuente || '', verificado: x.verificado || '' };
        }).sort(function (a, b) { return a.id - b.id; });
        ORIGEN = 'cuenta';
      });
    }).catch(function () { /* sin conexión o sin permiso: se queda el calendario base */ });
  }
  function pintarOrigen() {
    var fest = FESTS.filter(function (f) { return !plataforma(f); }).length, plat = FESTS.length - fest;
    $('fx-n-fest').textContent = fest;
    $('fx-cal-n').textContent = fest + (fest === 1 ? ' festival' : ' festivales') + (plat ? ' y ' + plat + (plat === 1 ? ' plataforma' : ' plataformas') : '');
    var ver = FESTS.filter(function (f) { return f.verificado; }).length;
    $('fx-cal-origen').textContent = ORIGEN === 'cuenta'
      ? 'Calendario mantenido por la coordinación LAED · ' + ver + ' de ' + FESTS.length + ' con datos verificados.'
      : 'Calendario base de la edición 2025–2026 · datos por verificar en cada convocatoria.';
  }
  var tGuardar = null;
  function guardar() {
    if (!listo) return;
    aviso('Guardando…');
    clearTimeout(tGuardar);
    tGuardar = setTimeout(function () {
      tGuardar = null;
      Store.guardar(E).then(function () { aviso(S.demo ? 'Vista de demostración: tu avance se queda en esta pestaña.' : 'Guardado en tu cuenta.'); },
        function () { aviso('No se pudo guardar. Revisa tu conexión; lo intentaremos con tu siguiente cambio.', true); });
    }, 700);
  }
  /* Si se cierra o recarga la página con un guardado pendiente, se guarda de inmediato */
  function guardarYa() {
    if (!tGuardar || !listo) return;
    clearTimeout(tGuardar); tGuardar = null;
    Store.guardar(E).catch(function () {});
  }
  window.addEventListener('pagehide', guardarYa);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') guardarYa(); });
  function aviso(t, err) { var a = $('fx-guardado'); if (a) { a.textContent = t; a.classList.toggle('err', !!err); } }

  /* ── Normaliza lo leído (cuenta, demostración o navegador) a lo que aceptan las reglas ── */
  function proyectoNormal(p, id) {
    p = p || {};
    var ids = CHECKS.map(function (c) { return c.id; });
    return { id: limpio(p.id, 24) || id, nombre: limpio(p.nombre, 120), tecnica: TECNICAS.indexOf(p.tecnica) >= 0 ? p.tecnica : '2D', duracion: limpio(p.duracion, 40),
      idioma: limpio(p.idioma, 60), estado: ESTADOS_CORTO[p.estado] ? p.estado : 'en-produccion',
      checks: (p.checks || []).filter(function (c, i, a) { return ids.indexOf(c) >= 0 && a.indexOf(c) === i; }) };
  }
  function postNormal(x, pids, activo) {
    x = x || {};
    var fid = +x.festival || 0; fid = ALIAS[fid] || fid;
    var f = fid ? festival(fid) : null;
    var hist = (x.historial || []).filter(function (h) { return h && EST[h.e] && esIso(h.f); }).slice(-30).map(function (h) { return { e: h.e, f: h.f }; });
    var estado = EST[x.estado] ? x.estado : 'planeada';
    var n = { id: limpio(x.id, 24) || nuevoId('x'), proyecto: pids.indexOf(x.proyecto) >= 0 ? x.proyecto : activo, festival: f ? fid : 0,
      nombre: limpio(f ? f.n : x.nombre, 120), pais: limpio(f ? f.co : x.pais, 60), url: /^https:\/\/\S+$/.test(x.url || '') ? String(x.url).slice(0, 300) : '',
      categoria: limpio(x.categoria, 80), plataforma: PLATAF[x.plataforma] ? x.plataforma : '', estado: estado,
      deadline: esIso(x.deadline) ? x.deadline : '', aviso: esIso(x.aviso) ? x.aviso : '', enviado: esIso(x.enviado) ? x.enviado : '',
      costo: limpio(x.costo, 40), costoUsd: Math.max(0, Math.min(10000, Math.round(+x.costoUsd || 0))),
      estreno: ESTRENO[x.estreno] != null ? x.estreno : '', notas: limpio(x.notas, 600), historial: hist.length ? hist : [{ e: estado, f: hoy() }] };
    return n.nombre.length >= 2 ? n : null;
  }
  function normal(x) {
    x = x || {};
    var n = vacio(), legado = x.v !== 2;
    if (legado) {
      n.proyectos = [proyectoNormal(Object.assign({}, x.proyecto, { id: 'p1', checks: x.checks }), 'p1')];
    } else {
      n.proyectos = (x.proyectos || []).slice(0, 6).map(function (p, i) { return proyectoNormal(p, 'p' + (i + 1)); })
        .filter(function (p, i, a) { return a.map(function (q) { return q.id; }).indexOf(p.id) === i; });
      if (!n.proyectos.length) n.proyectos = [proyectoVacio()];
    }
    var pids = n.proyectos.map(function (p) { return p.id; });
    n.activo = pids.indexOf(x.activo) >= 0 ? x.activo : pids[0];
    var fidOk = function (v) { v = ALIAS[v] || v; return festival(v) ? v : 0; };
    n.favoritos = (x.favoritos || []).map(fidOk).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).slice(0, 100);
    var pr = x.preferencias || {};
    n.preferencias = { region: ['todas', 'mexico', 'latam', 'internacional'].indexOf(pr.region) >= 0 ? pr.region : 'todas',
      presupuesto: ['cualquiera', 'bajo', 'gratis'].indexOf(pr.presupuesto) >= 0 ? pr.presupuesto : 'cualquiera' };
    var lista = [];
    if (legado) {
      // v1: «ruta» (festivales del calendario) y «propios» (festivales escritos a mano) pasan a postulaciones del proyecto
      (x.ruta || []).map(fidOk).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).forEach(function (fid) {
        var f = festival(fid);
        lista.push({ id: nuevoId('r'), proyecto: 'p1', festival: fid, estado: 'planeada', deadline: f && f.deadline, url: f && f.url });
      });
      var MAPA = { pendiente: 'planeada', enviado: 'inscrita', seleccionado: 'seleccionada', rechazado: 'no_seleccionada' };
      (x.propios || []).slice(0, 60).forEach(function (f) {
        lista.push({ id: nuevoId('m'), proyecto: 'p1', festival: 0, nombre: f.nombre, estado: MAPA[f.estado] || 'planeada', costo: f.fee, estreno: f.premiere ? 'requerido' : '',
          notas: [f.deadline && 'Deadline: ' + f.deadline, f.notas].filter(Boolean).join(' · ') });
      });
    } else lista = x.postulaciones || [];
    var vistos = {};
    n.postulaciones = lista.slice(0, 150).map(function (p) { return postNormal(p, pids, n.activo); }).filter(function (p) {
      if (!p) return false;
      var k = p.festival ? p.festival + '|' + p.proyecto : p.id;
      if (vistos[k]) return false; vistos[k] = 1; return true;
    });
    return n;
  }
  /* Avance guardado por la guía original en este navegador (mismo sitio laedudem.github.io) */
  function delNavegador() {
    try {
      var p = JSON.parse(localStorage.getItem('festivalProjectV2') || 'null');
      var fav = JSON.parse(localStorage.getItem('cal2_starred') || '[]'), ruta = JSON.parse(localStorage.getItem('cal2_route') || '[]');
      if (!p && !fav.length && !ruta.length) return null;
      p = p || {};
      return { proyecto: { nombre: p.name, tecnica: p.technique, duracion: p.duration, idioma: p.language, estado: p.status },
        checks: (p.checks || []).filter(function (c) { return c.done; }).map(function (c) { return c.id; }),
        propios: (p.festivals || []).map(function (f) { return { id: f.id, nombre: f.name, deadline: f.deadline, fee: f.fee, premiere: f.premiere, notas: f.notes, estado: f.status }; }),
        favoritos: fav, ruta: ruta };
    } catch (e) { return null; }
  }

  /* ── Postulaciones: crear, cambiar estado (con historial) y quitar ── */
  function agregarPostulacion(d) {
    if (E.postulaciones.length >= 150) { aviso('Llegaste al máximo de 150 postulaciones. Quita las que ya no necesites.', true); return null; }
    var p = postNormal(Object.assign({ id: nuevoId(d.festival ? 'r' : 'm'), proyecto: E.activo, estado: 'planeada' }, d), E.proyectos.map(function (q) { return q.id; }), E.activo);
    if (!p) return null;
    E.postulaciones.push(p); return p;
  }
  function cambiarEstado(p, estado) {
    if (!EST[estado] || p.estado === estado) return;
    p.estado = estado;
    p.historial.push({ e: estado, f: hoy() }); if (p.historial.length > 30) p.historial = p.historial.slice(-30);
    if (estado === 'inscrita' && !p.enviado) p.enviado = hoy();
  }
  function quitarPostulacion(id) { E.postulaciones = E.postulaciones.filter(function (x) { return x.id !== id; }); }
  /* «+ Mi ruta» en el calendario: agrega como «Por inscribir»; si sigue sin inscribirse, lo quita */
  function alternarRuta(fid) {
    var p = postDe(fid);
    if (p && p.estado === 'planeada') { quitarPostulacion(p.id); return false; }
    if (p && p.estado === 'retirada') { cambiarEstado(p, 'planeada'); return true; }
    if (p) return true;
    var f = festival(fid);
    agregarPostulacion({ festival: fid, url: f.fuente || f.url, deadline: f.deadline });
    return true;
  }

  /* ── Recomendaciones: «Tabla de priorización» y fases de la guía, con los datos del calendario ── */
  var TEC_TAGS = { '2D': ['2D'], '3D': ['3D'], 'Stop Motion': [], 'Experimental': ['Experimental'], 'Mixta': ['2D', '3D'], 'Motion Design': ['2D', 'Arte Digital'], 'VFX': ['3D'], 'Realtime': ['3D', 'Videojuegos'] };
  function costoDe(f) { var t = String(f.fee || '').toLowerCase(); if (/gratis|free/.test(t)) return 0; var m = /(\d+)/.exec(t); return m ? +m[1] : null; }
  function fase(f) {
    if (f.lv === 'S' || f.lv === 'A') return 'Fase 2 · Prestigio internacional';
    if (f.tags.indexOf('México') >= 0 || f.tags.indexOf('Latinoamérica') >= 0) return 'Fase 3 · Nacional y latinoamericana';
    if (f.cat === 'Estudiantil') return 'Fase 4 · Estudiantil y universitaria';
    if (['Experimental', 'Arte Digital', 'Videojuegos'].some(function (t) { return f.tags.indexOf(t) >= 0; })) return 'Fase 5 · Nicho';
    return '';
  }
  function evaluar(f, p) {
    var r = [], pts = 0, c = costoDe(f), pref = E.preferencias;
    var logros = delProyecto(p.id).filter(function (x) { return LOGRO.indexOf(x.estado) >= 0; }).length;
    var tec = TEC_TAGS[p.tecnica] || [];
    if (tec.some(function (t) { return f.tags.indexOf(t) >= 0; })) { pts += 3; r.push('Programa ' + p.tecnica); }
    if (f.st) { pts += 2; r.push('Acepta estudiantes'); }
    if (c === 0) { pts += 2; r.push('Gratis'); } else if (c != null && c <= 25) { pts += 1; r.push('Costo bajo (' + f.fee + ')'); } else if (c != null && c > 60) pts -= 2; else if (c != null && c > 30) pts -= 1;
    var mx = f.tags.indexOf('México') >= 0, la = mx || f.tags.indexOf('Latinoamérica') >= 0;
    if (pref.region === 'mexico' && mx) { pts += 2; r.push('En México'); }
    if (pref.region === 'latam' && la) { pts += 2; r.push(mx ? 'En México' : 'Latinoamérica'); }
    if (pref.region === 'internacional' && !la) { pts += 1; r.push('Internacional'); }
    if (!logros && (f.lv === 'C' || f.lv === 'B')) { pts += 1; r.push('Bueno para primeras selecciones'); }
    if (logros && (f.lv === 'S' || f.lv === 'A')) { pts += 1; r.push('Ya tienes ' + logros + (logros === 1 ? ' selección' : ' selecciones')); }
    if (f.deadline && dias(f.deadline) >= 0 && dias(f.deadline) <= 60) { pts += 1; r.push('Cierra ' + cuenta(dias(f.deadline))); }
    var prio = pts >= 6 ? ['Alta', 'fx-pr-alta'] : pts >= 3 ? ['Media', 'fx-pr-media'] : ['Baja', 'fx-pr-baja'];
    return { pts: pts, razones: r, prio: prio };
  }
  function recomendados(p) {
    var pref = E.preferencias;
    return FESTS.filter(function (f) {
      if (plataforma(f) || postDe(f.id, p.id)) return false;
      if (f.deadline && dias(f.deadline) < 0) return false;
      var c = costoDe(f);
      if (pref.presupuesto === 'gratis' && c !== 0) return false;
      if (pref.presupuesto === 'bajo' && !(c === 0 || (c != null && c <= 25))) return false;
      return true;
    }).map(function (f) { return { f: f, ev: evaluar(f, p) }; })
      .sort(function (a, b) { return b.ev.pts - a.ev.pts || ({ S: 0, A: 1, B: 2, C: 3 }[a.f.lv] - { S: 0, A: 1, B: 2, C: 3 }[b.f.lv]) || a.f.n.localeCompare(b.f.n); })
      .slice(0, 6);
  }

  /* ── Alertas automáticas (estreno, fechas vencidas, resultados, presupuesto) ── */
  function alertas() {
    var l = delProyecto(E.activo), out = [], p = act();
    var logros = l.filter(function (x) { return LOGRO.indexOf(x.estado) >= 0; });
    var activas = l.filter(function (x) { return x.estado === 'planeada' || x.estado === 'inscrita'; });
    var mundial = activas.filter(function (x) { return x.estreno === 'mundial'; });
    if (logros.length) mundial.forEach(function (x) {
      out.push(['coral', '«' + x.nombre + '» pide estreno mundial y tu corto ya fue seleccionado en «' + logros[0].nombre + '». Confirma en las bases si todavía cumples el requisito antes de inscribir o de aceptar la selección.']);
    });
    else if (mundial.length > 1) out.push(['gold', mundial.length + ' festivales de tu ruta piden estreno mundial (' + mundial.map(function (x) { return x.nombre; }).join(', ') + '). Si te seleccionan en más de uno, solo podrás estrenar en uno: decide cuál es tu prioridad (sección 06 · Estrategia).']);
    l.forEach(function (x) {
      if (x.estado === 'planeada' && x.deadline && dias(x.deadline) < 0) out.push(['coral', 'El deadline de «' + x.nombre + '» fue el ' + fecha(x.deadline) + '. Si ya te inscribiste, cámbialo a «Inscrita»; si no, revisa si hay una fecha tardía o retíralo de tu ruta.']);
      else if (x.estado === 'planeada' && x.deadline && dias(x.deadline) <= 7) out.push(['gold', 'El deadline de «' + x.nombre + '» es ' + cuenta(dias(x.deadline)) + ' (' + fecha(x.deadline) + ').']);
      if (x.estado === 'inscrita' && x.aviso && dias(x.aviso) < 0) out.push(['violet', '«' + x.nombre + '» tenía resultados para el ' + fecha(x.aviso) + '. Revisa tu correo o la plataforma y actualiza el estado.']);
    });
    var sinFecha = l.filter(function (x) { return x.estado === 'planeada' && !x.deadline; }).length;
    if (sinFecha) out.push(['violet', sinFecha + (sinFecha === 1 ? ' festival de tu ruta no tiene' : ' festivales de tu ruta no tienen') + ' deadline registrado. Consulta la convocatoria y escríbelo para recibir recordatorios en «Próximas fechas».']);
    var usd = l.reduce(function (s, x) { return s + (x.costoUsd || 0); }, 0);
    if (usd > PRESUPUESTO_GUIA[1]) out.push(['gold', 'Llevas ' + usd + ' USD en inscripciones de este proyecto; la guía sugiere un máximo de ' + PRESUPUESTO_GUIA[0] + '–' + PRESUPUESTO_GUIA[1] + ' USD. Prioriza festivales gratuitos o con exención para estudiantes.']);
    var pct = Math.round(p.checks.length / CHECKS.length * 100);
    if (activas.some(function (x) { return x.estado === 'planeada'; }) && pct < 50) out.push(['violet', 'Tus materiales van en ' + pct + '%. Completa el paquete de inscripción (sección 10) antes de inscribirte.']);
    return out;
  }

  /* ── Navegación de la guía ── */
  function subnav() {
    var links = [].slice.call(document.querySelectorAll('.fx-sub-links a'));
    var secs = links.map(function (a) { return document.querySelector(a.getAttribute('href')); }).filter(Boolean);
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) {
          var on = a.getAttribute('href') === '#' + e.target.id;
          if (on) {
            a.setAttribute('aria-current', 'true');
            // Solo se desplaza la barra horizontal (scrollIntoView movería también la página)
            var ul = a.closest('.fx-sub-links'), l = a.offsetLeft - ul.offsetLeft, d = l + a.offsetWidth;
            if (l < ul.scrollLeft) ul.scrollLeft = l - 8; else if (d > ul.scrollLeft + ul.clientWidth) ul.scrollLeft = d - ul.clientWidth + 8;
          } else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    secs.forEach(function (s) { io.observe(s); });
  }
  /* Pestañas accesibles (flechas, Inicio y Fin) */
  function tabs() {
    document.querySelectorAll('[role=tablist]').forEach(function (tl) {
      var ts = [].slice.call(tl.querySelectorAll('[role=tab]'));
      function elegir(t, foco) {
        ts.forEach(function (x) {
          var on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
          $(x.getAttribute('aria-controls')).hidden = !on;
        });
        if (foco) t.focus();
      }
      tl.addEventListener('click', function (e) { var t = e.target.closest('[role=tab]'); if (t) elegir(t); });
      tl.addEventListener('keydown', function (e) {
        var i = ts.indexOf(document.activeElement); if (i < 0) return;
        var k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ts.length - 1 }[e.key];
        if (k === undefined) return; e.preventDefault(); elegir(ts[(k + ts.length) % ts.length], true);
      });
      tl._elegir = elegir;
    });
  }
  function irATab(id) { var t = $(id); if (t) t.closest('[role=tablist]')._elegir(t, true); }
  function irASeccion(id) { var s = $(id); if (s) { s.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'start' }); var h = s.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } }
  function puntos() {
    document.querySelectorAll('#fx-decision td[data-p]').forEach(function (td) {
      var v = +td.getAttribute('data-p');
      td.innerHTML = '<span class="fx-puntos5" role="img" aria-label="' + v + ' de 5">' + [1, 2, 3, 4, 5].map(function (i) { return '<i' + (i <= v ? ' class="on"' : '') + '></i>'; }).join('') + '</span>';
    });
  }

  /* ── Mi panel ── */
  function pill(estado) { var e = EST[estado]; return '<span class="fx-pill fx-est" style="--c:' + e[1] + '">' + e[0] + '</span>'; }
  function pintarProyectos() {
    $('fx-proy-sel').innerHTML = E.proyectos.map(function (p, i) {
      return '<option value="' + esc(p.id) + '"' + (p.id === E.activo ? ' selected' : '') + '>' + esc(p.nombre || 'Proyecto ' + (i + 1) + ' (sin nombre)') + ' · ' + esc(p.tecnica) + '</option>';
    }).join('');
    $('fx-borrar-proy').hidden = E.proyectos.length < 2;
    $('fx-nproy-btn').hidden = E.proyectos.length >= 6;
    var nom = act().nombre || 'tu proyecto';
    $('fx-reco-proy').textContent = nom; $('fx-check-proy').textContent = nom;
  }
  function pintarKpis() {
    var l = delProyecto(E.activo), n = function (e) { return l.filter(function (x) { return e.indexOf(x.estado) >= 0; }).length; };
    var logros = n(LOGRO), resueltas = logros + n(['no_seleccionada']), usd = l.reduce(function (s, x) { return s + (x.costoUsd || 0); }, 0);
    var k = [[n(['planeada']), 'Por inscribir'], [n(['inscrita']), 'Inscritas, esperando resultado'], [logros, 'Selecciones'], [n(['premiada']), 'Premios'],
      [resueltas ? Math.round(logros / resueltas * 100) + '%' : '—', 'Tasa de selección'], [usd + ' USD', 'Invertido (guía: ' + PRESUPUESTO_GUIA[0] + '\u2011' + PRESUPUESTO_GUIA[1] + ' USD)']];
    $('fx-kpis').innerHTML = k.map(function (x, i) { return '<div' + (i === 2 && logros ? ' class="fx-kpi-ok"' : '') + '><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('');
  }
  function pintarFechas() {
    var ev = [];
    delProyecto(E.activo).forEach(function (x) {
      if (x.estado === 'planeada' && x.deadline) ev.push({ f: x.deadline, x: x, t: 'Deadline de inscripción' });
      if (x.estado === 'inscrita' && x.aviso) ev.push({ f: x.aviso, x: x, t: 'Resultados' });
    });
    ev = ev.filter(function (e) { return dias(e.f) >= -14; }).sort(function (a, b) { return a.f.localeCompare(b.f); }).slice(0, 8);
    $('fx-fechas').innerHTML = ev.length ? ev.map(function (e) {
      var d = dias(e.f), u = d < 0 ? 'vencida' : d <= 7 ? 'urgente' : d <= 30 ? 'pronto' : '';
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.f);
      return '<li class="' + u + '"><span class="fx-dia" aria-hidden="true"><b>' + (+m[3]) + '</b>' + MES_CORTO[+m[2] - 1] + '</span><span><b>' + esc(e.x.nombre) + '</b><small>' + e.t + ' · ' + fecha(e.f) + '</small></span><em>' + cuenta(d) + '</em></li>';
    }).join('') : '<li class="fx-vacio-s">Sin fechas registradas. Escribe el deadline y la fecha de resultados de cada postulación para verlas aquí.</li>';
  }
  function pintarAlertas() {
    var a = alertas();
    $('fx-alertas').innerHTML = a.length ? a.map(function (x) { return '<li class="fx-al-' + x[0] + '">' + esc(x[1]) + '</li>'; }).join('')
      : '<li class="fx-vacio-s">Todo en orden: no hay fechas vencidas, conflictos de estreno ni resultados pendientes de registrar.</li>';
  }
  function pintarReco() {
    var f = $('fx-pref'); f.region.value = E.preferencias.region; f.presupuesto.value = E.preferencias.presupuesto;
    var l = recomendados(act());
    $('fx-reco').innerHTML = l.length ? l.map(function (r) {
      var f = r.f;
      return '<article class="fx-ccard fx-rcard"><div class="fx-ccard-h"><button class="fx-titulo" type="button" data-ficha="' + f.id + '">' + esc(f.n) + '</button>' + estrella(f) + '</div>' +
        '<div class="fx-meta"><span class="fx-pill ' + r.ev.prio[1] + '">Prioridad ' + r.ev.prio[0].toLowerCase() + '</span>' + nivel(f) + (fase(f) ? '<span class="fx-tag">' + esc(fase(f)) + '</span>' : '') + '</div>' +
        '<ul class="fx-razones">' + r.ev.razones.map(function (z) { return '<li>' + esc(z) + '</li>'; }).join('') + '</ul>' +
        '<div class="fx-ccard-f"><div class="fx-dl">' + (f.deadline ? 'Deadline: ' + esc(fecha(f.deadline)) : 'Deadline: ' + esc(f.dl)) + '<small>' + esc(f.co) + ' · ' + esc(f.fee) + '</small></div>' + botonRuta(f) + '</div></article>';
    }).join('') : '<p class="fx-vacio-s">No hay festivales que cumplan tus filtros y que no estén ya en tu ruta. Prueba con otra región o costo.</p>';
  }
  function opciones(obj, orden, valor) { return (orden || Object.keys(obj)).map(function (k) { var t = Array.isArray(obj[k]) ? obj[k][0] : obj[k]; return '<option value="' + esc(k) + '"' + (k === valor ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function pintarPostulaciones() {
    var base = V.pver === 'todos' ? E.postulaciones : delProyecto(E.activo);
    var cuenta2 = function (e) { return base.filter(function (x) { return x.estado === e; }).length; };
    $('fx-pf').innerHTML = '<button type="button" data-pf="" aria-pressed="' + !V.pf + '" style="--c:#7c3aed">Todas <i>' + base.length + '</i></button>' +
      EST_ORDEN.filter(function (e) { return cuenta2(e); }).map(function (e) { return '<button type="button" data-pf="' + e + '" aria-pressed="' + (V.pf === e) + '" style="--c:' + EST[e][1] + '">' + EST[e][0] + ' <i>' + cuenta2(e) + '</i></button>'; }).join('');
    var l = base.filter(function (x) { return !V.pf || x.estado === V.pf; }).sort(function (a, b) {
      return EST_ORDEN.indexOf(a.estado) - EST_ORDEN.indexOf(b.estado) || (a.deadline || '9999').localeCompare(b.deadline || '9999') || a.nombre.localeCompare(b.nombre);
    });
    var nomProy = {}; E.proyectos.forEach(function (p, i) { nomProy[p.id] = p.nombre || 'Proyecto ' + (i + 1); });
    $('fx-post').innerHTML = l.length ? l.map(function (x) {
      var prox = x.estado === 'planeada' && x.deadline ? 'Deadline ' + cuenta(dias(x.deadline)) : x.estado === 'inscrita' && x.aviso ? 'Resultados ' + cuenta(dias(x.aviso)) : '';
      var id = esc(x.id);
      return '<li><details class="fx-pitem" style="--c:' + EST[x.estado][1] + '"><summary><span class="fx-pitem-t"><b>' + esc(x.nombre) + '</b><small>' +
        [V.pver === 'todos' ? esc(nomProy[x.proyecto]) : '', esc(x.pais), prox].filter(Boolean).join(' · ') + '</small></span>' + pill(x.estado) + '</summary>' +
        '<form class="fx-form fx-pform" data-post="' + id + '" novalidate>' +
        '<label>Estado<select name="estado">' + opciones(EST, EST_ORDEN, x.estado) + '</select></label>' +
        '<label>Deadline<input type="date" name="deadline" value="' + esc(x.deadline) + '"></label>' +
        '<label>Fecha en que te inscribiste<input type="date" name="enviado" value="' + esc(x.enviado) + '"></label>' +
        '<label>Fecha de resultados<input type="date" name="aviso" value="' + esc(x.aviso) + '"></label>' +
        '<label>Costo pagado (USD aprox.)<input type="number" name="costoUsd" min="0" max="10000" step="1" inputmode="numeric" value="' + (x.costoUsd || '') + '"></label>' +
        '<label>Requisito de estreno<select name="estreno">' + opciones(ESTRENO, null, x.estreno) + '</select></label>' +
        '<label>Plataforma de inscripción<select name="plataforma">' + opciones(PLATAF, null, x.plataforma) + '</select></label>' +
        '<label>Categoría o sección<input name="categoria" maxlength="80" value="' + esc(x.categoria) + '" autocomplete="off"></label>' +
        '<label class="fx-ancho">Notas<textarea name="notas" rows="2" maxlength="600">' + esc(x.notas) + '</textarea></label>' +
        '<div class="fx-fila fx-ancho"><button class="fx-btn" type="submit">Guardar cambios</button>' +
        (x.festival ? '<button class="fx-btn fx-ghost" type="button" data-ficha="' + x.festival + '">Ver ficha</button>' : (x.url ? '<a class="fx-btn fx-ghost" href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">Abrir sitio ↗</a>' : '')) +
        '<button class="fx-btn fx-ghost fx-peligro" type="button" data-quitar="' + id + '">Quitar</button><span class="fx-pmsg" role="status"></span></div>' +
        '</form><div class="fx-hist"><p class="fx-mini">Historial</p><ol>' + x.historial.map(function (h) { return '<li>' + fecha(h.f) + ' · ' + EST[h.e][0] + '</li>'; }).join('') + '</ol></div></details></li>';
    }).join('') : '<li class="fx-vacio"><big aria-hidden="true">🎬</big>' + (base.length ? 'Ninguna postulación en ese estado.' : 'Aún no tienes festivales en tu ruta.<br><small>Agrégalos desde «Recomendados», desde el calendario (sección 11) o regístralos abajo.</small>') + '</li>';
  }
  function pintarPanel() { pintarProyectos(); pintarKpis(); pintarFechas(); pintarAlertas(); pintarReco(); pintarPostulaciones(); }

  /* ── Ficha del festival ── */
  function abrirFicha(id, origen) {
    var f = festival(id); if (!f) return;
    var st = ST[f.status] || ST.check, p = act(), post = postDe(f.id), ev = evaluar(f, p), c = costoDe(f);
    var fuente = f.fuente || f.url;
    var pasos = [
      fuente ? 'Lee las bases completas en la <a href="' + esc(fuente) + '" target="_blank" rel="noopener noreferrer">' + (f.fuente ? 'convocatoria' : 'página del festival') + ' ↗</a>: requisitos, duración máxima, fecha de terminación y estreno.' : 'Busca la convocatoria oficial en el sitio del festival antes de inscribir.',
      f.deadline ? 'Deadline verificado: <b>' + esc(fecha(f.deadline)) + '</b> (' + cuenta(dias(f.deadline)) + ').' : 'Fecha en el calendario: <b>' + esc(f.dl) + '</b>. Confírmala en la convocatoria y escríbela en tu postulación.',
      c === 0 ? 'Inscripción sin costo.' : 'Costo de referencia: <b>' + esc(f.fee) + '</b>. Pregunta si tienen exención o descuento para estudiantes.',
      f.st ? 'Tiene categoría o acepta obras de estudiantes.' : 'No aparece categoría para estudiantes: revisa si acepta trabajos de escuela.',
      'Prepara el paquete de inscripción: tus materiales de «' + esc(p.nombre || 'tu proyecto') + '» van en ' + Math.round(p.checks.length / CHECKS.length * 100) + '% (sección 10).',
      'Al inscribirte, cambia el estado a «Inscrita» y anota la fecha de resultados para que aparezca en Próximas fechas.'
    ];
    $('fx-ficha-in').innerHTML =
      '<div class="fx-ficha-h"><div><p class="fx-mini">' + esc(f.co) + (f.ci ? ' · ' + esc(f.ci) : '') + ' · ' + esc(f.cat) + '</p><h2 id="fx-ficha-t">' + esc(f.n) + '</h2></div>' +
      '<button class="fx-x" type="button" data-cerrar aria-label="Cerrar ficha">×</button></div>' +
      '<div class="fx-meta"><span class="fx-pill ' + st[1] + '">' + st[0] + '</span>' + nivel(f) + (f.st ? '<span class="fx-pill fx-stud">✓ Student</span>' : '') +
      f.tags.map(function (t) { var k = TAG_C[t] || ['rgba(255,255,255,.07)', '#c4c4dc']; return '<span class="fx-tag" style="--bg:' + k[0] + ';--c:' + k[1] + '">' + esc(t) + '</span>'; }).join('') + '</div>' +
      (f.note ? '<p class="fx-ficha-nota">' + esc(f.note) + '</p>' : '') +
      '<dl class="fx-ficha-d"><div><dt>Nivel</dt><dd>' + LV_TXT[f.lv] + '</dd></div>' + (fase(f) ? '<div><dt>En la ruta de la guía</dt><dd>' + esc(fase(f)) + '</dd></div>' : '') +
      '<div><dt>Deadline</dt><dd>' + esc(fecha(f.deadline) || f.dl) + '</dd></div><div><dt>Costo</dt><dd>' + esc(f.fee) + '</dd></div>' +
      '<div><dt>Edición de los datos</dt><dd>' + esc(f.edicion || '—') + '</dd></div><div><dt>Verificación</dt><dd>' + (f.verificado ? 'Verificado el ' + esc(fecha(f.verificado)) : 'Por verificar') + '</dd></div></dl>' +
      '<div class="fx-ficha-p"><span class="fx-pill ' + ev.prio[1] + '">Prioridad ' + ev.prio[0].toLowerCase() + ' para «' + esc(p.nombre || 'tu proyecto') + '»</span>' +
      (ev.razones.length ? '<ul class="fx-razones">' + ev.razones.map(function (z) { return '<li>' + esc(z) + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
      '<h3 class="fx-h3">Cómo participar</h3><ol class="fx-pasos">' + pasos.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>' +
      '<div class="fx-acciones">' + (post && post.estado !== 'planeada' && post.estado !== 'retirada' ? '<span class="fx-ficha-est">Tu postulación: ' + pill(post.estado) + '</span>' : botonRuta(f)) +
      estrella(f) + (f.url ? '<a class="fx-btn fx-ghost" href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">Sitio oficial ↗</a>' : '') + '</div>';
    var d = $('fx-ficha'); d._origen = origen || document.activeElement;
    if (!d.open) d.showModal();
    var x = d.querySelector('[data-cerrar]'); if (x) x.focus();
  }
  function cerrarFicha() { var d = $('fx-ficha'); if (d.open) d.close(); }

  /* ── Checklist del cortometraje (proyecto activo) ── */
  function pintarProyecto() {
    var f = $('fx-proy'), p = act();
    f.nombre.value = p.nombre; f.duracion.value = p.duracion; f.idioma.value = p.idioma; f.tecnica.value = p.tecnica; f.estado.value = p.estado;
  }
  function pintarResumen() {
    var p = act(), hechos = p.checks.length, pct = Math.round(hechos / CHECKS.length * 100);
    $('fx-proy-nombre').textContent = (p.nombre || 'Sin nombre') + ' — Preparación de materiales';
    $('fx-pct').textContent = pct + '%';
    $('fx-pct').style.color = pct >= 80 ? '#34d399' : pct >= 50 ? '#fbbf24' : '#f43f5e';
    var b = $('fx-barra'); b.setAttribute('aria-valuenow', pct);
    b.firstElementChild.style.width = pct + '%';
    b.firstElementChild.style.background = pct >= 80 ? '#34d399' : pct >= 50 ? 'linear-gradient(90deg,#f59e0b,#34d399)' : 'linear-gradient(90deg,#f43f5e,#f59e0b)';
    $('fx-hechos').textContent = hechos; $('fx-pend').textContent = CHECKS.length - hechos;
    var l = delProyecto(E.activo);
    $('fx-nfest').textContent = l.filter(function (x) { return x.estado !== 'retirada'; }).length;
    $('fx-nsel').textContent = l.filter(function (x) { return LOGRO.indexOf(x.estado) >= 0; }).length;
  }
  function pintarChecks() {
    var cats = [], p = act();
    CHECKS.forEach(function (c) { if (cats.indexOf(c.cat) < 0) cats.push(c.cat); });
    $('fx-checks').innerHTML = cats.map(function (cat) {
      var items = CHECKS.filter(function (c) { return c.cat === cat; }), n = items.filter(function (c) { return p.checks.indexOf(c.id) >= 0; }).length;
      return '<div class="fx-grupo"><div class="fx-grupo-h"><h4>' + esc(cat) + '</h4><span class="' + (n === items.length ? 'lleno' : '') + '">' + n + '/' + items.length + '</span></div>' +
        items.map(function (c) {
          return '<label class="fx-item"><input type="checkbox" data-check="' + c.id + '"' + (p.checks.indexOf(c.id) >= 0 ? ' checked' : '') + '><span>' + esc(c.label) + '</span></label>';
        }).join('') + '</div>';
    }).join('');
  }

  /* ── Calendario de festivales ── */
  function filtrados() {
    var q = $('fx-q').value.trim().toLowerCase(), fav = $('fx-cb-fav').checked, abiertos = $('fx-cb-open').checked, st = $('fx-cb-st').checked;
    return FESTS.filter(function (f) {
      if (fav && E.favoritos.indexOf(f.id) < 0) return false;
      if (abiertos && f.status !== 'open') return false;
      if (st && !f.st) return false;
      if (V.filtros.length && !V.filtros.some(function (k) { return f.tags.indexOf(k) >= 0; })) return false;
      if (q && (f.n + ' ' + f.co + ' ' + f.ci + ' ' + f.cat + ' ' + f.tags.join(' ')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  /* El nombre abre la ficha; el sitio oficial queda como enlace aparte */
  function nombre(f) {
    return '<span class="fx-nom"><button class="fx-titulo" type="button" data-ficha="' + f.id + '">' + esc(f.n) + '</button>' +
      (f.url ? '<a class="fx-ext" href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer" aria-label="Sitio oficial de ' + esc(f.n) + ' (se abre en otra pestaña)">↗</a>' : '') + '</span>';
  }
  function estrella(f) { var on = E.favoritos.indexOf(f.id) >= 0; return '<button class="fx-estrella" type="button" data-fav="' + f.id + '" aria-pressed="' + on + '" aria-label="Favorito: ' + esc(f.n) + '">' + (on ? '★' : '☆') + '</button>'; }
  function botonRuta(f, corto) {
    var p = postDe(f.id), on = !!p && p.estado !== 'retirada';
    if (p && on && p.estado !== 'planeada') return '<button class="fx-add fx-add-est" type="button" data-ir-post="' + esc(p.id) + '" style="--c:' + EST[p.estado][1] + '" aria-label="' + esc(EST[p.estado][0]) + ': ver tu postulación a ' + esc(f.n) + '">' + (corto ? '●' : esc(EST[p.estado][0])) + '</button>';
    return '<button class="fx-add" type="button" data-ruta="' + f.id + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Quitar de mi ruta: ' : 'Agregar a mi ruta: ') + esc(f.n) + '">' + (on ? (corto ? '✓' : '✓ En mi ruta') : (corto ? '+ ruta' : '+ Mi ruta')) + '</button>';
  }
  function nivel(f) { return '<span class="fx-pill fx-nivel" style="--bg:' + LV_BG[f.lv] + ';--c:' + LV[f.lv] + '" title="' + LV_TXT[f.lv] + '">' + f.lv + '</span>'; }
  function tarjeta(f, compacta) {
    var st = ST[f.status] || ST.check;
    return '<article class="fx-ccard' + (E.favoritos.indexOf(f.id) >= 0 ? ' fav' : '') + '" id="fest-' + f.id + '">' +
      '<div class="fx-ccard-h">' + nombre(f) + estrella(f) + '</div>' +
      '<div class="fx-meta"><span class="fx-pill ' + st[1] + '">' + st[0] + '</span>' + nivel(f) + (f.st ? '<span class="fx-pill fx-stud">✓ Student</span>' : '') + '</div>' +
      (f.tags.length ? '<div class="fx-meta">' + f.tags.slice(0, 3).map(function (t) { var c = TAG_C[t] || ['rgba(255,255,255,.07)', '#c4c4dc']; return '<span class="fx-tag" style="--bg:' + c[0] + ';--c:' + c[1] + '">' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="fx-ccard-f"><div class="fx-dl">' + (plataforma(f) ? 'Plataforma' : 'Deadline: ' + esc(fecha(f.deadline) || f.dl)) + '<small>' + esc(f.co) + ' · ' + esc(f.fee) + (f.edicion ? ' · ' + esc(f.edicion) : '') + '</small></div>' + botonRuta(f) + '</div>' +
      (f.note && !compacta ? '<p class="fx-note">' + esc(f.note) + '</p>' : '') + verificacion(f, compacta) + '</article>';
  }
  function verificacion(f, compacta) {
    if (compacta || (!f.verificado && !f.fuente)) return '';
    return '<p class="fx-verif">' + (f.verificado ? '✓ Verificado el ' + esc(fecha(f.verificado)) : 'Por verificar') +
      (f.fuente ? ' · <a href="' + esc(f.fuente) + '" target="_blank" rel="noopener noreferrer">Convocatoria ↗</a>' : '') + '</p>';
  }
  function fila(f) {
    var st = ST[f.status] || ST.check;
    return '<div class="fx-crow" id="fest-' + f.id + '">' + nivel(f) + '<div class="fx-ccard-h">' + nombre(f) + '</div><small class="fx-cpais">' + esc(f.co) + '</small>' +
      '<span class="fx-pill ' + st[1] + '">' + st[0] + '</span><small>' + esc(plataforma(f) ? 'Plataforma' : (fecha(f.deadline) || f.dl)) + '</small><span class="fx-crow-acc">' + estrella(f) + botonRuta(f, true) + '</span></div>';
  }
  function pintarCalendario() {
    var l = filtrados();
    $('fx-s-total').textContent = l.length;
    $('fx-s-open').textContent = l.filter(function (f) { return f.status === 'open'; }).length;
    $('fx-s-st').textContent = l.filter(function (f) { return f.st; }).length;
    $('fx-s-free').textContent = l.filter(function (f) { return costoDe(f) === 0; }).length;
    $('fx-s-ruta').textContent = enRuta().length; $('fx-ruta-n').textContent = enRuta().length;
    var out = $('fx-out');
    if (!l.length) { out.innerHTML = '<p class="fx-cal-vacio"><big aria-hidden="true">🎬</big><br>No se encontraron festivales.<br><small>Intenta ampliar la búsqueda o quitar filtros.</small></p>'; return; }
    if (V.vista === 'grid') out.innerHTML = '<div class="fx-cgrid">' + l.map(function (f) { return tarjeta(f, false); }).join('') + '</div>';
    else if (V.vista === 'list') out.innerHTML = '<div class="fx-clist">' + l.map(fila).join('') + '</div>';
    else {
      var g = {};
      l.forEach(function (f) { (g[f.month] = g[f.month] || []).push(f); });
      out.innerHTML = Object.keys(g).sort(function (a, b) { return a - b; }).map(function (m) {
        return '<div class="fx-tl"><h3>' + (+m === 0 ? 'Variable / Revisar convocatoria' : MESES[m - 1]) + ' <span>(' + g[m].length + ')</span></h3><div class="fx-cgrid">' +
          g[m].map(function (f) { return tarjeta(f, true); }).join('') + '</div></div>';
      }).join('');
    }
  }
  function pintarRuta() {
    var items = enRuta();
    $('fx-ruta-l').innerHTML = items.length ? items.map(function (x) {
      var f = festival(x.festival);
      return '<li>' + nivel(f) + '<b>' + esc(f.n) + '</b>' + pill(x.estado) + '<small>' + esc(f.co) + '</small>' +
        (x.estado === 'planeada' ? '<button class="fx-x" type="button" data-ruta="' + f.id + '" aria-label="Quitar de mi ruta: ' + esc(f.n) + '">×</button>' : '') + '</li>';
    }).join('') : '<li>Agrega festivales con el botón «+ Mi ruta» de cada tarjeta.</li>';
  }
  function pintarFiltros() {
    $('fx-filtros').innerHTML = FILTROS.map(function (f) {
      var on = f[0] === 'todo' ? !V.filtros.length : V.filtros.indexOf(f[0]) >= 0;
      return '<button type="button" data-filtro="' + esc(f[0]) + '" aria-pressed="' + on + '" style="--c:' + f[2] + '">' + esc(f[1]) + '</button>';
    }).join('');
  }
  function pintarUrgentes() {
    $('fx-urg').innerHTML = '<p class="fx-mini">⚡ Festivales clave — revisar convocatoria ahora</p>' + D.urgentes.map(function (u) {
      var f = festival(u.id); if (!f) return '';
      return '<button type="button" data-ir-fest="' + f.id + '"><i style="background:' + LV[f.lv] + '"></i><span><b>' + esc(f.n) + '</b><small>' + esc(u.cuando) + '</small></span></button>';
    }).join('');
  }
  /* Lleva a la tarjeta del festival (el original solo bajaba al calendario) */
  function irAFestival(id) {
    V.filtros = []; $('fx-cb-fav').checked = $('fx-cb-open').checked = $('fx-cb-st').checked = false; $('fx-q').value = '';
    pintarFiltros(); pintarCalendario();
    var c = $('fest-' + id); if (!c) return;
    c.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'center' });
    c.classList.remove('destacar'); void c.offsetWidth; c.classList.add('destacar');
    var a = c.querySelector('a,button'); if (a) a.focus({ preventScroll: true });
  }
  /* Abre una postulación en el panel */
  function irAPostulacion(id) {
    cerrarFicha();
    var x = E.postulaciones.filter(function (p) { return p.id === id; })[0]; if (!x) return;
    if (x.proyecto !== E.activo) V.pver = 'todos';
    V.pf = ''; $('fx-pver').value = V.pver; pintarPostulaciones();
    var f = document.querySelector('[data-post="' + id + '"]'); if (!f) return;
    var d = f.closest('details'); d.open = true;
    d.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'center' });
    d.querySelector('summary').focus({ preventScroll: true });
  }

  /* ── Exportar ── */
  function bajar(nombreArch, contenido, tipo) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([contenido], { type: tipo + ';charset=utf-8' })); a.download = nombreArch;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }
  var csv = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
  var base = function () { return (act().nombre || 'proyecto').replace(/[^\wáéíóúñü -]+/gi, '').trim().replace(/\s+/g, '-') || 'proyecto'; };
  function icsTexto(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function exportar(tipo) {
    var p = act(), mias = delProyecto(E.activo);
    if (tipo === 'resumen') {
      var hechos = p.checks.length;
      bajar('checklist-' + base() + '.txt', ['CHECKLIST DE RUTA DE FESTIVALES', 'Proyecto: ' + (p.nombre || 'Sin nombre'), 'Técnica: ' + p.tecnica + ' | Duración: ' + p.duracion + ' | Idioma: ' + p.idioma,
        'Progreso de materiales: ' + hechos + '/' + CHECKS.length + ' (' + Math.round(hechos / CHECKS.length * 100) + '%)', '\n=== MATERIALES ==='].concat(
        CHECKS.map(function (c) { return '[' + (p.checks.indexOf(c.id) >= 0 ? 'X' : ' ') + '] (' + c.cat + ') ' + c.label; }),
        ['\n=== FESTIVALES (' + mias.length + ') ==='],
        mias.map(function (x) { return '[' + EST[x.estado][0].toUpperCase() + '] ' + x.nombre + ' | Deadline: ' + (fecha(x.deadline) || '—') + ' | Costo: ' + (x.costoUsd ? x.costoUsd + ' USD' : x.costo || '—') + (x.estreno ? ' | ' + ESTRENO[x.estreno].toUpperCase() : '') + (x.notas ? ' | ' + x.notas : ''); })).join('\n'), 'text/plain');
    } else if (tipo === 'propios') {
      bajar('festivales-' + base() + '.csv', ['Festival,País,Estado,Deadline,Inscrita el,Resultados,Costo USD,Estreno,Plataforma,Categoría,Notas'].concat(mias.map(function (x) {
        return [x.nombre, x.pais, EST[x.estado][0], x.deadline, x.enviado, x.aviso, x.costoUsd || '', ESTRENO[x.estreno], PLATAF[x.plataforma], x.categoria, x.notas].map(csv).join(',');
      })).join('\n'), 'text/csv');
    } else if (tipo === 'palmares') {
      var lineas = [];
      E.proyectos.forEach(function (q) {
        var l = delProyecto(q.id).filter(function (x) { return LOGRO.indexOf(x.estado) >= 0; });
        if (!l.length) return;
        lineas.push((q.nombre || 'Proyecto sin nombre') + ' (' + q.tecnica + ')');
        l.forEach(function (x) {
          var h = x.historial.filter(function (y) { return y.e === x.estado; }).pop();
          lineas.push('  · ' + EST[x.estado][0] + ' — ' + x.nombre + (x.pais ? ', ' + x.pais.replace(/^\S+\s/, '') : '') + (x.categoria ? ' · ' + x.categoria : '') + (h ? ' · ' + h.f.slice(0, 4) : ''));
        });
        lineas.push('');
      });
      bajar('selecciones-y-premios.txt', 'SELECCIONES Y PREMIOS EN FESTIVALES\nPara tu CV, portafolio o LinkedIn. Revisa nombres y años antes de publicarlo.\n\n' + (lineas.length ? lineas.join('\n') : 'Todavía no registras selecciones ni premios.'), 'text/plain');
    } else if (tipo === 'ics') {
      var ev = [], sello = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
      E.postulaciones.forEach(function (x) {
        var nom = (E.proyectos.filter(function (q) { return q.id === x.proyecto; })[0] || {}).nombre || 'mi proyecto';
        if (x.estado === 'planeada' && x.deadline) ev.push([x.id + '-dl', x.deadline, 'Deadline: ' + x.nombre, 'Inscribir «' + nom + '» en ' + x.nombre]);
        if (x.estado === 'inscrita' && x.aviso) ev.push([x.id + '-res', x.aviso, 'Resultados: ' + x.nombre, 'Revisar resultados de «' + nom + '» en ' + x.nombre]);
      });
      if (!ev.length) { aviso('No hay deadlines ni fechas de resultados registradas para exportar.', true); return; }
      var dia = function (iso) { return iso.replace(/-/g, ''); };
      var sig = function (iso) { var d = new Date(Date.parse(iso + 'T00:00:00Z') + 864e5); return d.toISOString().slice(0, 10).replace(/-/g, ''); };
      bajar('fechas-festivales.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LAED UDEM//Ruta de festivales//ES', 'CALSCALE:GREGORIAN'].concat(
        [].concat.apply([], ev.map(function (e) {
          return ['BEGIN:VEVENT', 'UID:' + e[0] + '@comunidad-laed', 'DTSTAMP:' + sello, 'DTSTART;VALUE=DATE:' + dia(e[1]), 'DTEND;VALUE=DATE:' + sig(e[1]),
            'SUMMARY:' + icsTexto(e[2]), 'DESCRIPTION:' + icsTexto(e[3]), 'BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsTexto(e[2]), 'END:VALARM', 'END:VEVENT'];
        })), ['END:VCALENDAR']).join('\r\n') + '\r\n', 'text/calendar');
    } else if (tipo === 'calendario') {
      bajar('festivales-laed-udem.csv', 'Nombre,País,Ciudad,Categoría,Técnica,Nivel,Status,Deadline,Fee,Student,URL\n' + filtrados().map(function (f) {
        return [f.n, f.co, f.ci, f.cat, f.tags.join('|'), f.lv, f.status, f.dl, f.fee, f.st ? 'Sí' : 'No', f.url || ''].map(csv).join(',');
      }).join('\n'), 'text/csv');
    } else {
      var items = enRuta().map(function (x) { return festival(x.festival); });
      if (tipo === 'ruta-txt') bajar('mi-ruta-festivales.txt', 'MI RUTA DE FESTIVALES — LAED UDEM\n\n' + items.map(function (f, i) {
        return (i + 1) + '. ' + f.n + '\n   País: ' + f.co + ' · ' + f.ci + '\n   Nivel: ' + f.lv + ' · Status: ' + f.status + '\n   Deadline: ' + f.dl + ' · Fee: ' + f.fee + '\n   ' + (f.url || '—') + '\n   ' + f.note;
      }).join('\n\n'), 'text/plain');
      else bajar('mi-ruta.csv', 'Nombre,País,Nivel,Status,Deadline,Fee,URL\n' + items.map(function (f) { return [f.n, f.co, f.lv, f.status, f.dl, f.fee, f.url || ''].map(csv).join(','); }).join('\n'), 'text/csv');
    }
  }

  /* ── Eventos (delegados) ── */
  function repintar(foco) {
    pintarPanel(); pintarResumen(); pintarCalendario(); pintarRuta(); guardar();
    if (foco) { var b = document.querySelector(foco); if (b) b.focus({ preventScroll: true }); }
  }
  function eventos() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest('button,[data-ir]'); if (!t) return;
      if (t.hasAttribute('data-imprimir')) { window.print(); return; }
      if (t.hasAttribute('data-exportar')) { exportar(t.getAttribute('data-exportar')); return; }
      if (t.hasAttribute('data-ir')) { irATab(t.getAttribute('data-ir')); return; }
      if (t.hasAttribute('data-ir-sec')) { irASeccion(t.getAttribute('data-ir-sec')); return; }
      if (t.hasAttribute('data-ir-fest')) { irAFestival(+t.getAttribute('data-ir-fest')); return; }
      if (t.hasAttribute('data-ir-post')) { irAPostulacion(t.getAttribute('data-ir-post')); return; }
      if (t.hasAttribute('data-ficha')) { abrirFicha(+t.getAttribute('data-ficha'), t); return; }
      if (t.hasAttribute('data-cerrar')) { cerrarFicha(); return; }
      if (t.hasAttribute('data-filtro')) {
        var k = t.getAttribute('data-filtro');
        if (k === 'todo') V.filtros = []; else { var i = V.filtros.indexOf(k); if (i < 0) V.filtros.push(k); else V.filtros.splice(i, 1); }
        pintarFiltros(); pintarCalendario(); return;
      }
      if (t.hasAttribute('data-pf')) { V.pf = t.getAttribute('data-pf'); pintarPostulaciones(); var b = document.querySelector('[data-pf="' + V.pf + '"]'); if (b) b.focus(); return; }
      if (t.hasAttribute('data-vista')) {
        V.vista = t.getAttribute('data-vista');
        document.querySelectorAll('[data-vista]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); });
        pintarCalendario(); return;
      }
      var zona = t.closest('#fx-out') ? '#fx-out ' : t.closest('#fx-reco') ? '#fx-reco ' : t.closest('#fx-ficha') ? '#fx-ficha ' : t.closest('#fx-ruta') ? '#fx-ruta ' : '';
      if (t.hasAttribute('data-fav')) {
        var id = +t.getAttribute('data-fav'), j = E.favoritos.indexOf(id);
        if (j < 0) E.favoritos.push(id); else E.favoritos.splice(j, 1);
        if (zona === '#fx-ficha ') { t.setAttribute('aria-pressed', String(j < 0)); t.textContent = j < 0 ? '★' : '☆'; }
        repintar(zona && zona !== '#fx-ficha ' ? zona + '[data-fav="' + id + '"]' : null); return;
      }
      if (t.hasAttribute('data-ruta')) {
        var fid = +t.getAttribute('data-ruta'), on = alternarRuta(fid);
        if (zona === '#fx-ficha ') { abrirFicha(fid); repintar(null); return; }
        repintar(zona === '#fx-reco ' ? null : zona ? zona + '[data-ruta="' + fid + '"]' : null);
        if (zona === '#fx-reco ' && on) aviso('Agregado a tu ruta: aparece en «Mis postulaciones» como «Por inscribir».');
        return;
      }
      if (t.hasAttribute('data-quitar')) {
        var pid = t.getAttribute('data-quitar'), x = E.postulaciones.filter(function (y) { return y.id === pid; })[0];
        if (x && confirm('¿Quitar «' + x.nombre + '» de tus postulaciones? Se borran también sus fechas, notas e historial. Si ya te inscribiste y no quieres seguir, mejor cambia el estado a «Retirada».')) { quitarPostulacion(pid); repintar(null); }
      }
    });
    // Ficha: cerrar con clic fuera y devolver el foco
    $('fx-ficha').addEventListener('click', function (e) { if (e.target === this) cerrarFicha(); });
    $('fx-ficha').addEventListener('close', function () { var o = this._origen; if (o && document.contains(o)) o.focus({ preventScroll: true }); });
    // Proyectos
    $('fx-proy-sel').addEventListener('change', function () { E.activo = this.value; V.pf = ''; pintarProyecto(); pintarChecks(); repintar('#fx-proy-sel'); });
    $('fx-nproy-btn').addEventListener('click', function () {
      var f = $('fx-nproy'), abrir = f.hidden; f.hidden = !abrir; this.setAttribute('aria-expanded', String(abrir)); this.textContent = abrir ? '✕ Cancelar' : '+ Nuevo proyecto';
      if (abrir) f.nombre.focus();
    });
    $('fx-nproy').addEventListener('submit', function (e) {
      e.preventDefault();
      var n = limpio(this.nombre.value, 120);
      if (!n) { $('fx-nproy-err').textContent = 'Escribe el nombre del proyecto.'; this.nombre.focus(); return; }
      if (E.proyectos.length >= 6) { $('fx-nproy-err').textContent = 'Puedes llevar hasta 6 proyectos.'; return; }
      var p = proyectoVacio(nuevoId('p')); p.nombre = n; p.tecnica = this.tecnica.value;
      E.proyectos.push(p); E.activo = p.id; V.pf = '';
      this.reset(); this.hidden = true; $('fx-nproy-err').textContent = '';
      var b = $('fx-nproy-btn'); b.setAttribute('aria-expanded', 'false'); b.textContent = '+ Nuevo proyecto';
      pintarProyecto(); pintarChecks(); repintar('#fx-proy-sel');
      aviso('Proyecto creado. Completa sus datos y materiales en la sección 10.');
    });
    $('fx-borrar-proy').addEventListener('click', function () {
      var p = act(), n = delProyecto(p.id).length;
      if (E.proyectos.length < 2) return;
      if (!confirm('¿Eliminar «' + (p.nombre || 'proyecto sin nombre') + '»? Se borran sus datos, sus materiales y ' + n + (n === 1 ? ' postulación' : ' postulaciones') + '. No se puede deshacer.')) return;
      E.postulaciones = E.postulaciones.filter(function (x) { return x.proyecto !== p.id; });
      E.proyectos = E.proyectos.filter(function (q) { return q.id !== p.id; }); E.activo = E.proyectos[0].id;
      pintarProyecto(); pintarChecks(); repintar('#fx-proy-sel');
    });
    $('fx-pref').addEventListener('change', function (e) { E.preferencias[e.target.name] = e.target.value; pintarReco(); guardar(); });
    $('fx-pver').addEventListener('change', function () { V.pver = this.value; V.pf = ''; pintarPostulaciones(); });
    // Editar una postulación
    $('fx-post').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, id = f.getAttribute('data-post'), x = E.postulaciones.filter(function (y) { return y.id === id; })[0]; if (!x) return;
      var msg = f.querySelector('.fx-pmsg'), err = '';
      ['deadline', 'enviado', 'aviso'].forEach(function (k) { if (f[k].value && !esIso(f[k].value)) err = 'Revisa las fechas.'; });
      var usd = f.costoUsd.value === '' ? 0 : +f.costoUsd.value;
      if (!(usd >= 0 && usd <= 10000)) err = 'El costo debe ser un número entre 0 y 10000.';
      if (err) { msg.textContent = err; return; }
      x.deadline = f.deadline.value; x.enviado = f.enviado.value; x.aviso = f.aviso.value; x.costoUsd = Math.round(usd);
      x.estreno = f.estreno.value; x.plataforma = f.plataforma.value; x.categoria = limpio(f.categoria.value, 80); x.notas = limpio(f.notas.value, 600);
      cambiarEstado(x, f.estado.value);
      pintarPanel(); pintarResumen(); pintarCalendario(); pintarRuta(); guardar();
      var nf = document.querySelector('[data-post="' + id + '"]');
      if (nf) { nf.closest('details').open = true; nf.querySelector('.fx-pmsg').textContent = 'Cambios guardados.'; nf.querySelector('button[type=submit]').focus({ preventScroll: true }); }
    });
    // Registrar un festival fuera del calendario
    $('fx-nuevo').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = this, n = limpio(f.nombre.value, 120), url = f.url.value.trim();
      if (n.length < 2) { $('fx-nuevo-err').textContent = 'Escribe el nombre del festival.'; f.nombre.focus(); return; }
      if (url && !/^https:\/\/\S+$/.test(url)) { $('fx-nuevo-err').textContent = 'El enlace debe empezar con https://'; f.url.focus(); return; }
      var dup = delProyecto(E.activo).some(function (x) { return x.nombre.toLowerCase() === n.toLowerCase(); });
      if (dup) { $('fx-nuevo-err').textContent = 'Ese festival ya está en las postulaciones de este proyecto.'; return; }
      if (!agregarPostulacion({ festival: 0, nombre: n, pais: f.pais.value, url: url, deadline: f.deadline.value, estreno: f.estreno.value, categoria: f.categoria.value, notas: f.notas.value })) return;
      $('fx-nuevo-err').textContent = ''; f.reset(); f.closest('details').open = false;
      repintar(null); aviso('Festival agregado a tu ruta como «Por inscribir».');
    });
    // Datos del proyecto
    $('fx-proy').addEventListener('input', function (e) {
      var c = e.target.name; if (!c) return;
      var max = { nombre: 120, duracion: 40, idioma: 60 }[c];
      act()[c] = max ? limpio(e.target.value, max) : e.target.value;
      pintarResumen(); pintarProyectos(); if (c === 'tecnica') pintarReco(); guardar();
    });
    $('fx-proy').addEventListener('submit', function (e) { e.preventDefault(); });
    $('fx-reiniciar').addEventListener('click', function () {
      if (!confirm('¿Reiniciar los datos y materiales de este proyecto? Tus postulaciones, favoritos y otros proyectos se conservan.')) return;
      var p = act(), v = proyectoVacio(p.id); Object.keys(v).forEach(function (k) { p[k] = v[k]; });
      pintarProyecto(); pintarChecks(); repintar(null);
    });
    // Materiales
    $('fx-checks').addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-check'); if (!id) return;
      var ch = act().checks, i = ch.indexOf(id); if (e.target.checked && i < 0) ch.push(id); else if (!e.target.checked && i >= 0) ch.splice(i, 1);
      var g = e.target.closest('.fx-grupo'), n = g.querySelectorAll('input:checked').length, tot = g.querySelectorAll('input').length, s = g.querySelector('.fx-grupo-h span');
      s.textContent = n + '/' + tot; s.classList.toggle('lleno', n === tot);
      pintarResumen(); pintarAlertas(); guardar();
    });
    // Calendario
    var tq; $('fx-q').addEventListener('input', function () { clearTimeout(tq); tq = setTimeout(pintarCalendario, 150); });
    ['fx-cb-fav', 'fx-cb-open', 'fx-cb-st'].forEach(function (id) { $(id).addEventListener('change', pintarCalendario); });
    $('fx-ruta-btn').addEventListener('click', function () {
      V.rutaAbierta = !V.rutaAbierta; $('fx-ruta').hidden = !V.rutaAbierta; this.setAttribute('aria-expanded', String(V.rutaAbierta)); pintarRuta();
    });
  }

  /* ── Arranque ── */
  function pintarTodo() { pintarProyecto(); pintarChecks(); pintarResumen(); pintarPanel(); pintarFiltros(); pintarUrgentes(); pintarCalendario(); pintarRuta(); }
  function iniciar(s) {
    S = s;
    $('who').textContent = s.correo + ' · ' + LAEDAuth.perfiles[s.perfil];
    $('out').addEventListener('click', function () { LAEDAuth.signOut(); location.reload(); });
    pintarOrigen(); pintarTodo();
    aviso('Cargando tu avance…');
    cargarCatalogo(s).then(function () { pintarOrigen(); pintarTodo(); return Store.iniciar(s); }).then(function (guardado) {
      if (guardado) {
        E = normal(guardado); listo = true; pintarTodo();
        if (guardado.v !== 2) { Store.guardar(E).then(function () { aviso('Actualizamos tu avance al nuevo panel: tu ruta y tus festivales ahora son postulaciones de «' + (act().nombre || 'tu proyecto') + '».'); }, function () {}); return; }
        aviso(s.demo ? 'Vista de demostración: tu avance se queda en esta pestaña.' : 'Tu avance está guardado en tu cuenta.'); return;
      }
      var previo = !s.demo && delNavegador();
      listo = true;
      if (previo) {
        E = normal(previo); pintarTodo();
        Store.guardar(E).then(function () { aviso('Importamos a tu cuenta el avance que tenías en este navegador.'); }, function () { aviso('No se pudo guardar tu avance. Revisa tu conexión.', true); });
      } else aviso(s.demo ? 'Vista de demostración: tu avance se queda en esta pestaña.' : 'Lo que registres se guarda en tu cuenta.');
    }, function () { listo = false; aviso('No se pudo cargar tu avance. Recarga la página; mientras tanto, los cambios no se guardan.', true); });
  }

  subnav(); tabs(); puntos(); eventos();
  LAEDAuth.guard({
    titulo: 'Ruta de <span>festivales</span>',
    texto: 'Entra con tu cuenta de Comunidad LAED para consultar la guía de festivales, organizar las postulaciones de tus cortometrajes y armar tu ruta. Disponible para alumnos, ExLAED y profesores.',
    opciones: ['alumno', 'egresado', 'profesor'],
    onReady: iniciar
  });
})();
