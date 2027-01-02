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
    ['Stop Motion', 'Stop motion', '#fb7185'], ['Videojuegos', 'Videojuegos', '#10b981'], ['XR', 'XR', '#60a5fa'], ['Estudiantil', 'Estudiantil', '#34d399'], ['Latinoamérica', 'LATAM', '#60a5fa'], ['México', 'México', '#fb7185']];
  var LV = { S: '#f43f5e', A: '#f59e0b', B: '#60a5fa', C: '#a78bfa' };
  var LV_BG = { S: 'rgba(244,63,94,.1)', A: 'rgba(245,158,11,.1)', B: 'rgba(37,99,235,.1)', C: 'rgba(109,40,217,.1)' };
  var LV_TXT = { S: 'Nivel S · máximo prestigio internacional', A: 'Nivel A · prestigio alto', B: 'Nivel B · buena visibilidad', C: 'Nivel C · primeras selecciones' };
  var TAG_C = { '2D': ['rgba(109,40,217,.2)', '#a78bfa'], '3D': ['rgba(37,99,235,.2)', '#60a5fa'], 'Experimental': ['rgba(244,63,94,.2)', '#fb7185'], 'Arte Digital': ['rgba(245,158,11,.2)', '#fbbf24'],
    'Stop Motion': ['rgba(244,63,94,.16)', '#fb7185'], 'XR': ['rgba(37,99,235,.2)', '#60a5fa'],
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
  /* Perfil del proyecto (rutas personalizadas) y dossier (entregables de texto) */
  var TIPOS_OBRA = { corto: 'Cortometraje', largo: 'Largometraje', serie: 'Serie o piloto', videoclip: 'Videoclip', motion: 'Motion graphics', documental: 'Documental animado', videojuego: 'Videojuego', xr: 'XR / inmersivo' };
  var PERFILES = { estudiante: 'Estudiante', egresado: 'Egresado o nuevo realizador', profesional: 'Profesional con trayectoria' };
  var OBJETIVOS = { exhibicion: 'Exhibición y público', reconocimiento: 'Reconocimiento y premios', distribucion: 'Distribución o venta', networking: 'Contactos y networking', desarrollo: 'Desarrollo de un nuevo proyecto', industria: 'Entrar a la industria' };
  var PRESUP = { gratis: 'Solo gratuitos', bajo: 'Bajo (hasta 150 USD)', medio: 'Medio (hasta 400 USD)', alto: 'Sin límite fijo' };
  var VIAJE = { quizas: 'Depende del apoyo', si: 'Sí', no: 'No' };
  var DOSSIER = [
    ['logline', 'Logline', 300, 'Una o dos frases: quién, qué quiere y qué se lo impide.'],
    ['sinopsisCorta', 'Sinopsis corta', 600, 'Unas 50 palabras para catálogos y plataformas.'],
    ['sinopsis', 'Sinopsis larga', 2000, 'Entre 150 y 300 palabras: la historia completa sin revelar el final.'],
    ['statement', 'Statement de dirección', 2500, 'Por qué hiciste esta obra y cómo lo cuenta tu propuesta visual.'],
    ['bio', 'Biografía del director o del equipo', 1500, 'En tercera persona: formación, obras y selecciones.'],
    ['creditos', 'Ficha técnica y créditos', 1500, 'Duración, técnica, formato, idioma, país, año y créditos principales.'],
    ['enlaces', 'Enlaces (screener, tráiler, press kit)', 300, 'Screener privado con contraseña y tráiler público.']
  ];
  function proyectoVacio(id) {
    var d = {}; DOSSIER.forEach(function (x) { d[x[0]] = ''; });
    return { id: id || 'p1', nombre: '', tecnica: '2D', duracion: '', idioma: 'Español / Spanish', estado: 'en-produccion', checks: [],
      tipoObra: 'corto', perfil: 'estudiante', objetivos: ['exhibicion'], presupuesto: 'bajo', viaje: 'quizas', genero: '', estilo: '', dossier: d };
  }
  function vacio() { return { v: 2, proyectos: [proyectoVacio()], activo: 'p1', postulaciones: [], favoritos: [], curso: [], preferencias: { region: 'todas', presupuesto: 'cualquiera' } }; }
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
        propios: [], ruta: [], favoritos: x.favoritos, proyectos: x.proyectos, activo: x.activo, postulaciones: x.postulaciones, preferencias: x.preferencias, curso: x.curso };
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
            fee: x.fee, st: !!x.st, url: x.url || '', note: x.note || '', edicion: x.edicion || '', deadline: x.deadline || '', fuente: x.fuente || '', verificado: x.verificado || '',
            tipo: x.tipo || '', obras: x.obras || [], periodicidad: x.periodicidad || '', ultima: x.ultima || '', actividad: x.actividad || '', estreno: x.estreno || '', calificador: x.calificador || '', consultado: x.consultado || '' };
        }).sort(function (a, b) { return a.id - b.id; });
        ORIGEN = 'cuenta';
      });
    }).catch(function () { /* sin conexión o sin permiso: se queda el calendario base */ });
  }
  function pintarOrigen() {
    var fest = FESTS.filter(function (f) { return !plataforma(f); }).length, plat = FESTS.length - fest;
    $('fx-n-fest').textContent = fest;
    var ind = FESTS.filter(function (f) { return INDUSTRIA.indexOf(tipoDe(f)) >= 0; }).length;
    $('fx-cal-n').textContent = (fest - ind) + ' festivales, premios y showcases' + (ind ? ', ' + ind + ' mercados, laboratorios y foros de pitching' : '') + (plat ? ' y ' + plat + (plat === 1 ? ' plataforma' : ' plataformas') : '');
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
      checks: (p.checks || []).filter(function (c, i, a) { return ids.indexOf(c) >= 0 && a.indexOf(c) === i; }),
      tipoObra: TIPOS_OBRA[p.tipoObra] ? p.tipoObra : 'corto', perfil: PERFILES[p.perfil] ? p.perfil : 'estudiante',
      objetivos: (p.objetivos || ['exhibicion']).filter(function (o, i, a) { return OBJETIVOS[o] && a.indexOf(o) === i; }),
      presupuesto: PRESUP[p.presupuesto] ? p.presupuesto : 'bajo', viaje: VIAJE[p.viaje] ? p.viaje : 'quizas',
      genero: limpio(p.genero, 60), estilo: limpio(p.estilo, 80),
      dossier: DOSSIER.reduce(function (o, x) { o[x[0]] = String((p.dossier || {})[x[0]] || '').replace(/[<>{}\\]/g, '').slice(0, x[2]); return o; }, {}) };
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
    n.curso = (x.curso || []).filter(function (c, i, a) { return /^[a-z0-9-]{1,16}$/.test(c) && a.indexOf(c) === i; }).slice(0, 40);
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
  /* Lo que recibe cada registro. Los del calendario original no traen «obras» ni «tipo»: se infieren de su categoría */
  function obrasDe(f) { return f.obras && f.obras.length ? f.obras : f.cat === 'Videojuegos' ? ['videojuego'] : plataforma(f) ? ['corto', 'videoclip', 'motion'] : ['corto']; }
  function tipoDe(f) { return f.tipo || (plataforma(f) ? 'plataforma' : 'festival'); }
  var INDUSTRIA = ['mercado', 'laboratorio', 'residencia', 'pitching'];
  var TIPOS_OP = { festival: 'Festival', premio: 'Premio', mercado: 'Mercado', laboratorio: 'Laboratorio', residencia: 'Residencia', pitching: 'Pitching', showcase: 'Showcase', competencia: 'Competencia', jam: 'Game jam', plataforma: 'Plataforma' };
  var TOPE = { gratis: 0, bajo: 25, medio: 60, alto: Infinity };   // costo por inscripción, según la «Tabla de priorización» (sección 06)
  function cabe(f, p) { var c = costoDe(f); return p.presupuesto === 'alto' || c === 0 || (c != null && c <= TOPE[p.presupuesto]) || (c == null && p.presupuesto !== 'gratis'); }
  function evaluar(f, p) {
    var r = [], pts = 0, c = costoDe(f), pref = E.preferencias, tipo = tipoDe(f), obj = p.objetivos || [];
    var logros = delProyecto(p.id).filter(function (x) { return LOGRO.indexOf(x.estado) >= 0; }).length;
    var tec = TEC_TAGS[p.tecnica] || [];
    if (p.tecnica === 'Stop Motion' && f.tags.indexOf('Stop Motion') >= 0) { pts += 3; r.push('Programa stop motion'); }
    else if (tec.some(function (t) { return f.tags.indexOf(t) >= 0; })) { pts += 3; r.push('Programa ' + p.tecnica); }
    if (f.obras && f.obras.indexOf(p.tipoObra) >= 0 && p.tipoObra !== 'corto') { pts += 2; r.push('Recibe ' + TIPOS_OBRA[p.tipoObra].toLowerCase()); }
    if (f.st && p.perfil !== 'profesional') { pts += 2; r.push('Acepta estudiantes'); }
    if (c === 0) { pts += 2; r.push('Gratis'); } else if (c != null && c <= 25) { pts += 1; r.push('Costo bajo (' + f.fee + ')'); } else if (c != null && c > 60) pts -= 2; else if (c != null && c > 30) pts -= 1;
    var mx = f.tags.indexOf('México') >= 0, la = mx || f.tags.indexOf('Latinoamérica') >= 0;
    if (pref.region === 'mexico' && mx) { pts += 2; r.push('En México'); }
    if (pref.region === 'latam' && la) { pts += 2; r.push(mx ? 'En México' : 'Latinoamérica'); }
    if (pref.region === 'internacional' && !la) { pts += 1; r.push('Internacional'); }
    var nuevo = p.perfil === 'estudiante' || (p.perfil === 'egresado' && !logros);
    if (nuevo && !logros && (f.lv === 'C' || f.lv === 'B')) { pts += 1; r.push('Bueno para primeras selecciones'); }
    if ((logros || p.perfil === 'profesional') && (f.lv === 'S' || f.lv === 'A')) { pts += 1; r.push(logros ? 'Ya tienes ' + logros + (logros === 1 ? ' selección' : ' selecciones') : 'Acorde a tu trayectoria'); }
    if (obj.indexOf('reconocimiento') >= 0) { if (f.lv === 'S' || f.lv === 'A') { pts += 2; r.push('Prestigio alto'); } if (f.calificador) { pts += 2; r.push('Califica: ' + f.calificador); } }
    if (obj.indexOf('exhibicion') >= 0 && tipo === 'festival') pts += 1;
    if ((obj.indexOf('networking') >= 0 || obj.indexOf('industria') >= 0) && (INDUSTRIA.indexOf(tipo) >= 0 || tipo === 'showcase')) { pts += 2; r.push(tipo === 'showcase' ? 'Vitrina ante la industria' : 'Encuentro profesional'); }
    if (obj.indexOf('distribucion') >= 0 && tipo === 'mercado') { pts += 2; r.push('Mercado: compradores y distribuidores'); }
    if (obj.indexOf('desarrollo') >= 0 && (tipo === 'laboratorio' || tipo === 'residencia' || tipo === 'pitching')) { pts += 2; r.push('Desarrollo de proyectos'); }
    if (p.viaje === 'no' && INDUSTRIA.indexOf(tipo) >= 0 && !mx) { pts -= 2; r.push('Requiere viajar'); }
    if (f.actividad === 'no_confirmado') { pts -= 2; r.push('Actividad no confirmada'); }
    if (f.actividad === 'abierta') { pts += 1; r.push('Convocatoria abierta'); }
    if (f.deadline && dias(f.deadline) >= 0 && dias(f.deadline) <= 60) { pts += 1; r.push('Cierra ' + cuenta(dias(f.deadline))); }
    var prio = pts >= 6 ? ['Alta', 'fx-pr-alta'] : pts >= 3 ? ['Media', 'fx-pr-media'] : ['Baja', 'fx-pr-baja'];
    return { pts: pts, razones: r, prio: prio };
  }
  /* Registros que tienen sentido para el proyecto: reciben su tipo de obra, caben en su presupuesto
     y su deadline verificado no ha pasado */
  function candidatos(p, conRuta) {
    return FESTS.filter(function (f) {
      if (!conRuta && postDe(f.id, p.id)) return false;
      if (obrasDe(f).indexOf(p.tipoObra) < 0) return false;
      if (f.deadline && dias(f.deadline) < 0) return false;
      return cabe(f, p);
    });
  }
  var ORDEN_LV = { S: 0, A: 1, B: 2, C: 3 };
  function ordenar(l, p) {
    return l.map(function (f) { return { f: f, ev: evaluar(f, p) }; })
      .sort(function (a, b) { return b.ev.pts - a.ev.pts || ORDEN_LV[a.f.lv] - ORDEN_LV[b.f.lv] || a.f.n.localeCompare(b.f.n); });
  }
  function recomendados(p, fuera) { return ordenar(candidatos(p).filter(function (f) { return !plataforma(f) && !(fuera && fuera[f.id]); }), p).slice(0, 6); }

  /* ── Itinerario razonado: etapas de la «Ruta crítica» de la guía (sección 04) aplicadas al perfil del proyecto ── */
  function itinerario(p) {
    var base = candidatos(p, true), usados = {};
    var pct = Math.round(p.checks.length / CHECKS.length * 100), dos = DOSSIER.filter(function (x) { return (p.dossier[x[0]] || '').trim(); }).length;
    var obj = p.objetivos || [], estudiante = p.perfil !== 'profesional';
    function tomar(filtro, n) {
      var l = ordenar(base.filter(function (f) { return !usados[f.id] && filtro(f); }), p);
      var sel = l.slice(0, n + 3); sel.forEach(function (x) { usados[x.f.id] = 1; });
      return { principales: sel.slice(0, n), alternativas: sel.slice(n) };
    }
    var festival = function (f) { return tipoDe(f) === 'festival' || tipoDe(f) === 'premio' || tipoDe(f) === 'competencia' || tipoDe(f) === 'showcase'; };
    var et = [];
    et.push({ id: 'prep', titulo: 'Prepara el paquete de inscripción', cuando: '1–2 meses antes de inscribir',
      porque: 'Ninguna convocatoria revisa una obra sin materiales completos. Tus materiales van en ' + pct + '% y tu dossier tiene ' + dos + ' de ' + DOSSIER.length + ' textos.',
      accion: pct < 80 || dos < 5 ? 'Completa materiales y dossier en la Checklist antes de pagar una inscripción.' : 'Tu paquete está listo: revisa los requisitos técnicos de cada convocatoria.' });
    if (p.tipoObra === 'videojuego') {
      et.push(Object.assign({ id: 'show', titulo: 'Festivales, premios y showcases de videojuegos', cuando: 'Según la convocatoria de cada evento',
        porque: 'En videojuegos se inscribe una versión jugable (demo o vertical slice) con tráiler y press kit; las vitrinas de estudiantes y las competencias regionales son la puerta de entrada.' },
        tomar(function (f) { return festival(f); }, 3)));
    } else {
      var top = obj.indexOf('reconocimiento') >= 0 || p.perfil !== 'estudiante' || delProyecto(p.id).some(function (x) { return LOGRO.indexOf(x.estado) >= 0; });
      if (top) et.push(Object.assign({ id: 'estreno', titulo: 'Estreno y prestigio internacional', cuando: 'Primeros meses después de terminar la obra',
        porque: 'Los festivales de mayor nivel suelen pedir estreno mundial o internacional: decide cuál será tu primera opción y no publiques la obra en línea mientras esperas respuesta.' },
        tomar(function (f) { return festival(f) && (f.lv === 'S' || f.lv === 'A'); }, 2)));
      et.push(Object.assign({ id: 'regional', titulo: 'Circuito nacional y latinoamericano', cuando: 'En paralelo o después del estreno',
        porque: 'Posiciona la obra en México y Latinoamérica, genera prensa y contactos cercanos, y muchos de estos festivales aceptan estrenos nacionales o regionales.' },
        tomar(function (f) { return festival(f) && (f.tags.indexOf('México') >= 0 || f.tags.indexOf('Latinoamérica') >= 0); }, 3)));
      if (estudiante) et.push(Object.assign({ id: 'estudiantil', titulo: 'Festivales y categorías estudiantiles', cuando: 'Mientras seas estudiante o recién egresado (revisa la antigüedad que acepta cada uno)',
        porque: 'Compites con obras hechas en condiciones parecidas a las tuyas: son las primeras selecciones más alcanzables y construyen historial.' },
        tomar(function (f) { return festival(f) && (f.cat === 'Estudiantil' || f.st); }, 3)));
      et.push(Object.assign({ id: 'nicho', titulo: 'Festivales especializados en tu técnica o enfoque', cuando: 'A lo largo de la ruta',
        porque: 'Cuando la técnica o el tema coinciden con la línea del festival, aumenta la afinidad con su selección.' },
        tomar(function (f) { var t = TEC_TAGS[p.tecnica] || []; return festival(f) && ['Experimental', 'Arte Digital', 'Stop Motion', 'XR', 'Videojuegos'].some(function (k) { return f.tags.indexOf(k) >= 0 && (t.indexOf(k) >= 0 || (p.tecnica === k) || (k === 'Experimental' && p.tecnica === 'Experimental')); }) || (festival(f) && t.some(function (k) { return f.tags.indexOf(k) >= 0; })); }, 3)));
    }
    if (obj.some(function (o) { return ['networking', 'industria', 'distribucion', 'desarrollo'].indexOf(o) >= 0; }))
      et.push(Object.assign({ id: 'industria', titulo: 'Mercados, laboratorios y encuentros profesionales', cuando: 'Cuando tengas obra terminada que mostrar o un proyecto nuevo en desarrollo',
        porque: 'Aquí no se exhibe la obra: se presentan proyectos y se conoce a productores, distribuidores, estudios y publishers. Revisa la etapa de proyecto que pide cada convocatoria.' },
        tomar(function (f) { return INDUSTRIA.indexOf(tipoDe(f)) >= 0 || tipoDe(f) === 'showcase'; }, 3)));
    et.push(Object.assign({ id: 'cierre', titulo: 'Cierre y publicación', cuando: 'Al terminar la ruta (suele ser entre 12 y 18 meses)',
      porque: 'Publica la obra completa con créditos, genera breakdown y making of, y actualiza CV, portafolio y LinkedIn con tus selecciones (exportación «Selecciones y premios»).' },
      { principales: ordenar(FESTS.filter(function (f) { return plataforma(f) && obrasDe(f).indexOf(p.tipoObra) >= 0; }), p).slice(0, 2), alternativas: [] }));
    return et;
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
    var tope = { gratis: 0, bajo: 150, medio: 400 }[p.presupuesto];
    if (tope != null && usd > tope) out.push(['gold', 'Llevas ' + usd + ' USD en inscripciones de este proyecto y tu presupuesto es «' + PRESUP[p.presupuesto] + '». La guía sugiere ' + PRESUPUESTO_GUIA[0] + '–' + PRESUPUESTO_GUIA[1] + ' USD por proyecto: prioriza gratuitos o con exención para estudiantes.']);
    else if (tope == null && usd > PRESUPUESTO_GUIA[1]) out.push(['gold', 'Llevas ' + usd + ' USD en inscripciones de este proyecto; la guía sugiere ' + PRESUPUESTO_GUIA[0] + '–' + PRESUPUESTO_GUIA[1] + ' USD por proyecto.']);
    var pct = Math.round(p.checks.length / CHECKS.length * 100);
    if (activas.some(function (x) { return x.estado === 'planeada'; }) && pct < 50) out.push(['violet', 'Tus materiales van en ' + pct + '%. Completa el paquete de inscripción en la Checklist antes de inscribirte.']);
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
  /* Acordeón único del módulo: botón [data-acc] con aria-expanded y aria-controls */
  function abrirAcc(b, abrir) {
    if (!b) return; var p = $(b.getAttribute('aria-controls')); if (!p) return;
    b.setAttribute('aria-expanded', String(abrir)); p.hidden = !abrir;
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
    $('fx-reco-proy').textContent = nom;
    var p = act(); $('fx-perfil-res').textContent = [TIPOS_OBRA[p.tipoObra], PERFILES[p.perfil], 'presupuesto ' + PRESUP[p.presupuesto].toLowerCase(), p.objetivos.length + (p.objetivos.length === 1 ? ' objetivo' : ' objetivos')].join(' · ');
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
    var f = $('fx-pref'); f.region.value = E.preferencias.region;
    var enItin = {}; itinerario(act()).forEach(function (e) { (e.principales || []).concat(e.alternativas || []).forEach(function (x) { enItin[x.f.id] = 1; }); });
    var l = recomendados(act(), enItin);
    $('fx-reco-n').textContent = l.length + (l.length === 1 ? ' festival' : ' festivales');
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
    }).join('') : '<li class="fx-vacio"><big aria-hidden="true">🎬</big>' + (base.length ? 'Ninguna postulación en ese estado.' : 'Aún no tienes festivales en tu ruta.<br><small>Agrégalos desde la pestaña «Ruta», desde el directorio o regístralos abajo.</small>') + '</li>';
  }
  function pintarItinerario() {
    var p = act();
    $('fx-itin-perfil').textContent = 'Para «' + (p.nombre || 'tu proyecto') + '»: ' + [TIPOS_OBRA[p.tipoObra], p.tecnica, PERFILES[p.perfil], 'presupuesto ' + PRESUP[p.presupuesto].toLowerCase(),
      'viajar: ' + VIAJE[p.viaje].toLowerCase()].join(' · ') + '. Objetivos: ' + (p.objetivos.length ? p.objetivos.map(function (o) { return OBJETIVOS[o].toLowerCase(); }).join(', ') : 'sin definir') +
      '. Cada etapa propone opciones principales y alternativas con sus motivos; las que ya están en tu ruta muestran su estado.';
    $('fx-itin').innerHTML = itinerario(p).map(function (e, i) {
      var item = function (x, alt) {
        var f = x.f, post = postDe(f.id), req = [tipoDe(f) !== 'festival' ? TIPOS_OP[tipoDe(f)] : '', f.estreno ? 'Estreno: ' + f.estreno : '', 'Costo: ' + f.fee, f.deadline ? 'Deadline ' + fecha(f.deadline) : 'Fecha: ' + f.dl].filter(Boolean).join(' · ');
        return '<li class="' + (alt ? 'alt' : '') + '"><div class="fx-et-f"><button class="fx-titulo" type="button" data-ficha="' + f.id + '">' + esc(f.n) + '</button>' + nivel(f) +
          '<span class="fx-pill ' + x.ev.prio[1] + '">' + x.ev.prio[0] + '</span></div><small>' + esc(f.co) + ' · ' + esc(req) + '</small>' +
          (x.ev.razones.length ? '<small class="fx-et-r">' + esc(x.ev.razones.slice(0, 4).join(' · ')) + '</small>' : '') + botonRuta(f) + '</li>';
      };
      var tiene = e.principales || e.alternativas;
      var nOp = (e.principales || []).length, abierta = i === 0;
      return '<li class="fx-etapa"><h4 class="fx-acc-hh"><button type="button" class="fx-acc-h fx-et-h" data-acc aria-expanded="' + abierta + '" aria-controls="fx-et-' + i + '"><span class="fx-et-n">' + String(i + 1).padStart(2, '0') + '</span><span class="fx-acc-t">' + esc(e.titulo) + '<small>' + esc(e.cuando) + '</small></span>' +
        '<span class="fx-acc-m">' + (nOp ? nOp + (nOp === 1 ? ' opción' : ' opciones') : '') + '</span><span class="fx-chev" aria-hidden="true"></span></button></h4><div class="fx-acc-p" id="fx-et-' + i + '"' + (abierta ? '' : ' hidden') + '>' +
        '<p>' + esc(e.porque) + '</p>' + (e.accion ? '<p class="fx-et-acc">→ ' + esc(e.accion) + '</p>' : '') +
        (tiene ? (e.principales.length ? '<p class="fx-mini">Opciones principales</p><ul class="fx-et-l">' + e.principales.map(function (x) { return item(x); }).join('') + '</ul>' : '<p class="fx-vacio-s">No hay registros del directorio que cumplan tu perfil en esta etapa. Ajusta presupuesto o tipo de obra, o busca en el calendario.</p>') +
          (e.alternativas.length ? '<details class="fx-et-alt"><summary>Alternativas (' + e.alternativas.length + ')</summary><ul class="fx-et-l">' + e.alternativas.map(function (x) { return item(x, true); }).join('') + '</ul></details>' : '') : '') + '</div></li>';
    }).join('');
  }
  function pintarPanel() { pintarProyectos(); pintarKpis(); pintarFechas(); pintarAlertas(); pintarItinerario(); pintarReco(); pintarPostulaciones(); }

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
      'Prepara el paquete de inscripción: tus materiales de «' + esc(p.nombre || 'tu proyecto') + '» van en ' + Math.round(p.checks.length / CHECKS.length * 100) + '% (verifícalos en la Checklist).',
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
      '<div><dt>Tipo</dt><dd>' + esc(TIPOS_OP[tipoDe(f)]) + '</dd></div><div><dt>Recibe</dt><dd>' + esc(obrasDe(f).map(function (o) { return TIPOS_OBRA[o]; }).join(', ')) + '</dd></div>' +
      (f.periodicidad ? '<div><dt>Periodicidad</dt><dd>' + esc(f.periodicidad) + '</dd></div>' : '') + (f.ultima ? '<div><dt>Última edición confirmada</dt><dd>' + esc(f.ultima) + '</dd></div>' : '') +
      (f.estreno ? '<div><dt>Requisito de estreno</dt><dd>' + esc(f.estreno) + '</dd></div>' : '') + (f.calificador ? '<div><dt>Califica para</dt><dd>' + esc(f.calificador) + '</dd></div>' : '') +
      '<div><dt>Edición de los datos</dt><dd>' + esc(f.edicion || '—') + '</dd></div><div><dt>Verificación</dt><dd>' + (f.verificado ? 'Verificado el ' + esc(fecha(f.verificado)) : f.consultado ? 'Fuente consultada el ' + esc(fecha(f.consultado)) + '; fechas por confirmar' : 'Por verificar') + '</dd></div></dl>' +
      (f.actividad === 'no_confirmado' ? '<p class="fx-aviso">No encontramos una edición reciente confirmada. Revisa el sitio oficial antes de planear con este registro.</p>' : '') +
      '<div class="fx-ficha-p"><span class="fx-pill ' + ev.prio[1] + '">Prioridad ' + ev.prio[0].toLowerCase() + ' para «' + esc(p.nombre || 'tu proyecto') + '»</span>' +
      (ev.razones.length ? '<ul class="fx-razones">' + ev.razones.map(function (z) { return '<li>' + esc(z) + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
      '<h3 class="fx-h3">Cómo participar</h3><ol class="fx-pasos">' + pasos.map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ol>' +
      '<div class="fx-acciones">' + (post && post.estado !== 'planeada' && post.estado !== 'retirada' ? '<span class="fx-ficha-est">Tu postulación: ' + pill(post.estado) + '</span>' : botonRuta(f)) +
      estrella(f) + (f.url ? '<a class="fx-btn fx-ghost" href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">Sitio oficial ↗</a>' : '') + '</div>';
    var d = $('fx-ficha'); d._origen = origen || document.activeElement;
    if (!d.open) d.showModal();
    var x = d.querySelector('[data-cerrar]'); if (x) x.focus();
  }
  function cerrarFicha() { var d = $('fx-ficha'); if (d.open) d.close(); }


  /* ── Programa: módulos del curso (festivales-curso.js) ── */
  var CURSO = window.LAEDFestivalesCurso || { modulos: [], intro: '' };
  /* El programa del curso (festivales-curso.js) y los casos (festivales-casos.js) pesan ~260 KB y no se ven en la primera
     pantalla: se descargan después de que la página terminó de cargar, o antes si la persona se acerca a esas secciones. */
  var DIFERIDOS = null;
  function cargarDiferidos() {
    if (DIFERIDOS) return DIFERIDOS;
    function uno(archivo) {
      return new Promise(function (ok, mal) {
        var sc = document.createElement('script'); sc.src = './' + archivo; sc.async = true;
        sc.onload = ok; sc.onerror = function () { sc.remove(); mal(new Error(archivo)); };
        document.body.appendChild(sc);
      });
    }
    DIFERIDOS = Promise.all([uno('festivales-curso.js').then(function () { CURSO = window.LAEDFestivalesCurso || CURSO; pintarCurso(); }),
      uno('festivales-casos.js').then(function () { CASOS = window.LAEDFestivalesCasos || CASOS; pintarCasos(); })])
      .catch(function () {
        DIFERIDOS = null;
        ['fx-curso-etapas', 'fx-casos-lista'].forEach(function (id) {
          var el = $(id); if (el && !el.querySelector('[data-modulo],[data-caso]')) el.innerHTML = '<p class="fx-vacio">No se pudo cargar esta sección. <button type="button" class="fx-btn fx-ghost" data-recargar-diferidos>Intentar de nuevo</button></p>';
        });
      });
    return DIFERIDOS;
  }
  function cargando(id, texto) { var el = $(id); if (el) el.innerHTML = '<p class="fx-vacio" role="status">' + texto + '</p>'; }
  function pintarCurso() {
    if (!CURSO.modulos.length) { cargando('fx-curso-etapas', 'Cargando el programa…'); return; }
    var m = CURSO.modulos, hechos = m.filter(function (x) { return E.curso.indexOf(x.id) >= 0; }).length, pct = m.length ? Math.round(hechos / m.length * 100) : 0;
    $('fx-curso-intro').textContent = CURSO.intro || '';
    $('fx-curso-pct').textContent = hechos + ' de ' + m.length + ' módulos · ' + pct + '%';
    var b = $('fx-curso-barra'); b.setAttribute('aria-valuenow', pct); b.firstElementChild.style.width = pct + '%';
    // Cuatro etapas en acordeón, con el patrón de las etapas de la carrera
    if (!VE) { VE = {}; var pend = ETAPAS_CURSO.filter(function (e) { return m.slice(e.de - 1, e.a).some(function (x) { return E.curso.indexOf(x.id) < 0; }); })[0]; VE[(pend || ETAPAS_CURSO[0]).n] = true; }
    $('fx-curso-etapas').innerHTML = ETAPAS_CURSO.map(function (e) {
      var mods = m.slice(e.de - 1, e.a), h = mods.filter(function (x) { return E.curso.indexOf(x.id) >= 0; }).length, ab = !!VE[e.n];
      return '<div class="fx-acc fx-etapa-c"><h3 class="fx-acc-hh"><button type="button" class="fx-acc-h" data-acc data-etapa-curso="' + e.n + '" aria-expanded="' + ab + '" aria-controls="fx-ec-' + e.n + '">' +
        '<span class="fx-acc-n">' + String(e.n).padStart(2, '0') + '</span><span class="fx-acc-t">' + esc(e.t) + '<small>Módulos ' + e.de + '–' + e.a + ' · ' + esc(e.d) + '</small></span>' +
        '<span class="fx-acc-m' + (h === mods.length ? ' lleno' : '') + '">' + h + '/' + mods.length + '</span><span class="fx-chev" aria-hidden="true"></span></button></h3>' +
        '<div class="fx-acc-p" id="fx-ec-' + e.n + '"' + (ab ? '' : ' hidden') + '><ol class="fx-modulos">' + mods.map(function (x) {
          var ok = E.curso.indexOf(x.id) >= 0;
          return '<li class="fx-mod' + (ok ? ' hecho' : '') + '"><div class="fx-mod-top"><span class="fx-mod-n">' + esc(x.num) + '</span>' + (ok ? '<span class="fx-pill fx-ok-p">Completado</span>' : '') + '</div>' +
            '<h4>' + esc(x.titulo) + '</h4><p>' + esc(x.resumen) + '</p><small>' + x.lecciones.length + (x.lecciones.length === 1 ? ' lección' : ' lecciones') + ' · ejercicio aplicado</small>' +
            '<button class="fx-btn' + (ok ? ' fx-ghost' : '') + '" type="button" data-modulo="' + esc(x.id) + '">' + (ok ? 'Repasar' : 'Abrir módulo') + '</button></li>';
        }).join('') + '</ol></div></div>';
    }).join('');
    $('fx-curso-av').innerHTML = ETAPAS_CURSO.map(function (e) {
      var mods = m.slice(e.de - 1, e.a), h = mods.filter(function (x) { return E.curso.indexOf(x.id) >= 0; }).length;
      return '<li><span>' + String(e.n).padStart(2, '0') + ' · ' + esc(e.t) + '</span><b' + (h === mods.length ? ' class="lleno"' : '') + '>' + h + '/' + mods.length + '</b></li>';
    }).join('');
    // Plantillas agrupadas por la etapa del primer módulo que las usa
    var vistas = {};
    $('fx-plantillas').innerHTML = ETAPAS_CURSO.map(function (e) {
      var ids = []; m.slice(e.de - 1, e.a).forEach(function (x) { (x.plantillas || []).forEach(function (t) { if (!vistas[t]) { vistas[t] = 1; ids.push(t); } }); });
      var l = ids.map(function (t) { return (CURSO.plantillas || []).filter(function (y) { return y.id === t; })[0]; }).filter(Boolean);
      return l.length ? '<p class="fx-mini">' + esc(e.t) + '</p><div class="fx-plant-l">' + l.map(function (t) { return '<button type="button" class="fx-btn fx-ghost" data-plantilla="' + esc(t.id) + '">↓ ' + esc(t.titulo) + '</button>'; }).join('') + '</div>' : '';
    }).join('') + (CURSO.plantillas || []).filter(function (t) { return !vistas[t.id]; }).map(function (t) { return '<button type="button" class="fx-btn fx-ghost" data-plantilla="' + esc(t.id) + '">↓ ' + esc(t.titulo) + '</button>'; }).join('');
  }
  var VE = null;
  var ETAPAS_CURSO = [
    { n: 1, de: 1, a: 3, t: 'Entender el circuito y tu obra', d: 'ecosistema, identidad y elección de festivales' },
    { n: 2, de: 4, a: 6, t: 'Conocer los circuitos', d: 'corto y largo, técnicas, videojuegos y XR' },
    { n: 3, de: 7, a: 10, t: 'Preparar y planear', d: 'materiales, dossier, estreno y presupuesto' },
    { n: 4, de: 11, a: 13, t: 'Circular y crecer', d: 'resultados, mercados y trayectoria' }];
  function enlaces(l) { return (l || []).map(function (r) { return '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.t) + ' ↗</a>' + (r.nota ? '<small>' + esc(r.nota) + '</small>' : '') + '</li>'; }).join(''); }
  function abrirModulo(id, origen) {
    var m = CURSO.modulos, i = -1; m.forEach(function (x, k) { if (x.id === id) i = k; }); if (i < 0) return;
    var x = m[i], ok = E.curso.indexOf(x.id) >= 0; V.modulo = x.id;
    var casos = (x.casos || []).map(function (c) { var d = casoPorId(c); return d ? '<li><button class="fx-titulo" type="button" data-caso="' + esc(c) + '">' + esc(d.titulo || d.nombre) + '</button><small>' + esc(d.resumen || d.meta || '') + '</small></li>' : ''; }).join('');
    var ej = x.ejercicio || {};
    $('fx-modulo-in').innerHTML =
      '<div class="fx-ficha-h"><div><p class="fx-mini">Módulo ' + esc(x.num) + ' de ' + m.length + '</p><h2 id="fx-mod-t">' + esc(x.titulo) + '</h2></div><button class="fx-x" type="button" data-cerrar-mod aria-label="Cerrar módulo">×</button></div>' +
      '<div class="fx-lector-c"><nav class="fx-lector-ind" aria-label="Lecciones del módulo"><p class="fx-mini">En este módulo</p><ol>' +
      x.lecciones.map(function (l, k) { return '<li><button type="button" data-lec="fx-lec-' + k + '">' + esc(l.t) + '</button></li>'; }).join('') +
      '<li><button type="button" data-lec="fx-lec-ej">Ejercicio</button></li></ol></nav><div class="fx-lector-t">' +
      '<h3 class="fx-h3">Objetivos</h3><ul class="fx-ok">' + x.objetivos.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ul>' +
      x.lecciones.map(function (l, k) { return '<section class="fx-leccion" id="fx-lec-' + k + '"><h3 class="fx-h3">Lección ' + (k + 1) + ' · ' + esc(l.t) + '</h3>' + l.p.map(function (q) { return '<p>' + esc(q) + '</p>'; }).join('') +
        (l.lista ? '<ul class="fx-lista">' + l.lista.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' : '') + (l.fuentes ? '<p class="fx-fuentes">Fuentes: ' + l.fuentes.map(function (f) { return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">' + esc(f.t) + ' ↗</a>'; }).join(' · ') + '</p>' : '') + '</section>'; }).join('') +
      (casos ? '<h3 class="fx-h3">Casos para estudiar</h3><ul class="fx-mod-casos">' + casos + '</ul>' : '') +
      '<div class="fx-ejercicio" id="fx-lec-ej"><h3 class="fx-h3 fx-coral">Ejercicio con tu proyecto · ' + esc(ej.titulo || '') + '</h3><ol class="fx-pasos">' + (ej.pasos || []).map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>' +
      ((ej.acciones || []).length ? '<div class="fx-acciones">' + ej.acciones.map(function (a) { return '<button class="fx-btn fx-ghost" type="button" data-accion-curso="' + esc(a.ir) + '">' + esc(a.t) + '</button>'; }).join('') + '</div>' : '') + '</div>' +
      ((x.recursos || []).length ? '<h3 class="fx-h3">Recursos y referencias</h3><ul class="fx-refs">' + enlaces(x.recursos) + '</ul>' : '') +
      ((x.plantillas || []).length ? '<h3 class="fx-h3">Plantillas</h3><div class="fx-acciones">' + x.plantillas.map(function (t) { var d = (CURSO.plantillas || []).filter(function (y) { return y.id === t; })[0]; return d ? '<button class="fx-btn fx-ghost" type="button" data-plantilla="' + esc(t) + '">↓ ' + esc(d.titulo) + '</button>' : ''; }).join('') + '</div>' : '') +
      '<div class="fx-mod-nav">' + (i > 0 ? '<button class="fx-btn fx-ghost" type="button" data-modulo="' + esc(m[i - 1].id) + '">← Módulo ' + esc(m[i - 1].num) + '</button>' : '<span></span>') +
      '<button class="fx-btn" type="button" data-completar="' + esc(x.id) + '" aria-pressed="' + ok + '">' + (ok ? '✓ Completado' : 'Marcar como completado') + '</button>' +
      (i < m.length - 1 ? '<button class="fx-btn fx-ghost" type="button" data-modulo="' + esc(m[i + 1].id) + '">Módulo ' + esc(m[i + 1].num) + ' →</button>' : '<span></span>') + '</div></div></div>';
    var d = $('fx-modulo'); if (!d._origen || !d.open) d._origen = origen || document.activeElement;
    if (!d.open) d.showModal();
    d.querySelector('.fx-ficha-in').scrollTop = 0; d.scrollTop = 0;
    var t = $('fx-mod-t'); t.tabIndex = -1; t.focus();
  }
  function accionCurso(ir) {
    var d = $('fx-modulo'); if (d.open) d.close();
    var mapa = { dossier: ['checklist', 't-dos'], proyecto: ['panel', null, 'fx-perfil-b'], materiales: ['checklist', 't-mat'], itinerario: ['panel', 't-pruta', 'h-itin'], postulaciones: ['panel', 't-ppost', 'h-post'],
      fechas: ['panel', 't-pres', 'h-fechas'], calendario: ['cal'], casos: ['casos'], estrategia: ['estrategia'], ruta: ['ruta'], preparacion: ['preparacion'] };
    var m = mapa[ir] || [ir];
    if (m[1]) irATab(m[1]);
    if (ir === 'proyecto') abrirAcc($('fx-perfil-b'), true);
    var dest = $(m[2] || m[0]); if (!dest) return;
    dest.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'start' });
    dest.tabIndex = -1; dest.focus({ preventScroll: true });
  }

  /* ── Casos de estudio (festivales-casos.js) con el visor de las galerías de Comunidad (laed-visor.css) ── */
  var CASOS = window.LAEDFestivalesCasos || { cortos: [], trayectorias: [] };
  var VC = { tec: '' };
  function casoPorId(id) { return (CASOS.cortos || []).concat(CASOS.trayectorias || []).filter(function (c) { return c.id === id; })[0] || null; }
  function miniatura(c) {
    var img = c.img || (c.video && c.video.p === 'youtube' ? 'https://i.ytimg.com/vi/' + c.video.id + '/mqdefault.jpg' : '');
    var ini = ((c.titulo || c.nombre || '?').replace(/\(.*?\)/g, ' ').match(/[A-Za-zÀ-ÿ0-9]+/g) || ['?']).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
    return '<div class="gr-mini' + (img ? '' : ' vacia') + '" data-ini="' + esc(ini) + '"' + (c.video ? ' data-video' : '') + '>' + (img ? '<img src="' + esc(img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : '') +
      '<span class="gr-nivel">' + esc(c.etiqueta) + '</span></div>';
  }
  function pintarCasos() {
    if (!(CASOS.cortos || []).length && !(CASOS.trayectorias || []).length) { cargando('fx-casos-lista', 'Cargando los casos…'); cargando('fx-tray-lista', 'Cargando las trayectorias…'); return; }
    $('fx-casos-intro').textContent = CASOS.intro || ''; $('fx-tray-intro').textContent = CASOS.introTrayectorias || '';
    var tecs = []; (CASOS.cortos || []).forEach(function (c) { if (tecs.indexOf(c.grupo) < 0) tecs.push(c.grupo); });
    var ORDEN_T = ['2D', '3D', 'Stop motion', 'Híbrido']; tecs.sort(function (a, b) { return (ORDEN_T.indexOf(a) + 9) % 13 - (ORDEN_T.indexOf(b) + 9) % 13; });
    $('fx-casos-filtros').innerHTML = ['<button type="button" data-casos-tec="" aria-pressed="' + !VC.tec + '">Todos</button>'].concat(tecs.map(function (t) {
      return '<button type="button" data-casos-tec="' + esc(t) + '" aria-pressed="' + (VC.tec === t) + '">' + esc(t) + '</button>'; })).join('');
    var l = (CASOS.cortos || []).filter(function (c) { return !VC.tec || c.grupo === VC.tec; });
    $('fx-casos-cuenta').textContent = l.length + (l.length === 1 ? ' caso' : ' casos');
    $('fx-casos-lista').innerHTML = l.map(function (c) {
      return '<article class="gr-card">' + miniatura(c) + '<div class="gr-cuerpo"><h3>' + esc(c.titulo) + '</h3><p class="gr-rol">' + esc(c.tecnica) + '</p>' +
        '<p class="gr-meta">' + esc([c.creadores, c.escuela, c.pais, c.anio].filter(Boolean).join(' · ')) + '</p><p class="gr-obs">' + esc(c.resumen) + '</p>' +
        '<div class="gr-acc"><button type="button" class="gr-ver" data-caso="' + esc(c.id) + '">Estudiar el caso</button>' + (c.video ? '' : '<span class="gr-fuente">Sin video público autorizado</span>') + '</div></div></article>';
    }).join('');
    // Trayectorias con el patrón de «Historias de éxito real»: portada de la obra, retrato pequeño abajo, nombre y datos
    $('fx-tray-lista').innerHTML = (CASOS.trayectorias || []).map(function (c) {
      var ini = iniciales(c.nombre), r = c.retrato;
      var obra = (c.obra || '').split(' · '), anio = /^\d{4}$/.test(obra[obra.length - 1]) ? obra.pop() : '';
      return '<article class="gr-card fx-perfil">' +
        '<div class="fx-perfil-portada"><span class="gr-nivel">' + esc(c.etiqueta) + '</span><b>' + esc(obra.join(' · ')) + '</b><small>' + esc([anio, c.disciplina].filter(Boolean).join(' · ')) + '</small></div>' +
        '<div class="fx-perfil-pie"><div class="fx-perfil-foto' + (r ? '' : ' vacia') + '" data-ini="' + esc(ini) + '">' +
          (r ? '<img src="' + esc(r.img) + '" alt="' + esc(r.quien) + '" decoding="async">' : '') + '</div>' +
        '<div class="fx-perfil-txt"><h3>' + esc(c.nombre) + '</h3><p class="gr-rol">' + esc(c.rol) + '</p><p class="gr-meta">' + esc(c.meta) + '</p></div></div>' +
        '<div class="gr-cuerpo"><p class="gr-obs">' + esc(c.resumen) + '</p><div class="gr-acc"><button type="button" class="gr-ver" data-caso="' + esc(c.id) + '">Ver trayectoria</button>' +
        (r ? '<a class="gr-fuente fx-credito" href="' + esc(r.fuente) + '" target="_blank" rel="noopener noreferrer">Foto: ' + esc(r.autor) + ' · ' + esc(r.licencia) + '</a>' : '') + '</div></div></article>';
    }).join('');
  }
  function iniciales(t) { return ((t || '?').replace(/\(.*?\)/g, ' ').match(/[A-Za-zÀ-ÿ0-9]+/g) || ['?']).filter(function (w) { return w.length > 1 || /[A-Z]/.test(w); }).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }
  function abrirCaso(id, origen) {
    var c = casoPorId(id); if (!c) return;
    var d = $('gr-visor'), marco = $('gr-v-marco');
    if (c.video) {
      var src = c.video.p === 'vimeo' ? 'https://player.vimeo.com/video/' + encodeURIComponent(c.video.id) + '?dnt=1' : 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(c.video.id) + '?rel=0';
      marco.hidden = false;
      marco.innerHTML = '<iframe src="' + src + '" title="' + esc((c.video.tipo || 'Cortometraje') + ': ' + (c.titulo || c.nombre)) + '" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    } else { marco.hidden = true; marco.innerHTML = ''; }
    var lista = function (t, l) { return l && l.length ? '<div class="gr-v-sec"><h4>' + esc(t) + '</h4><ul>' + l.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : ''; };
    var ruta = (c.ruta || []).length ? '<div class="gr-v-sec"><h4>' + (c.nombre ? 'Recorrido documentado' : 'Trayectoria de festivales') + '</h4><ol class="gr-v-linea">' + c.ruta.map(function (r) {
      return '<li><b>' + esc(r.cuando) + '</b><span>' + esc(r.que) + (r.fuente ? ' <a href="' + esc(r.fuente) + '" target="_blank" rel="noopener noreferrer">fuente ↗</a>' : '') + '</span></li>'; }).join('') + '</ol></div>' : '';
    var ficha = (c.ficha || []).length ? '<dl class="gr-v-ficha">' + c.ficha.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>' : '';
    $('gr-v-info').innerHTML = '<h3 id="gr-v-nombre">' + esc(c.titulo || c.nombre) + '</h3><p class="gr-v-meta">' + esc(c.nombre ? c.rol + ' · ' + c.meta : [c.tecnica, c.creadores, c.escuela, c.anio].filter(Boolean).join(' · ')) + '</p>' +
      (c.video && c.video.nota ? '<p class="gr-v-nota">' + esc(c.video.nota) + '</p>' : '') + (c.obra ? '<p class="gr-v-nota">Obra de referencia: ' + esc(c.obra) + ' · ' + esc(c.disciplina) + '</p>' : '') +
      (c.retrato ? '<p class="gr-v-nota">Foto de ' + esc(c.retrato.quien) + ': ' + esc(c.retrato.autor) + ', <a href="' + esc(c.retrato.licenciaUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(c.retrato.licencia) + '</a>, vía <a href="' + esc(c.retrato.fuente) + '" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>.</p>' : '') + (c.propuesta ? '<p>' + esc(c.propuesta) + '</p>' : '') + ficha + ruta +
      lista('Selecciones, premios y oportunidades', c.logros) + lista('Qué decisiones parecen haber contribuido (interpretación)', c.decisiones) + lista('Aprendizajes para tu proyecto', c.aprendizajes) +
      (c.pendientes && c.pendientes.length ? lista('Datos sin verificar', c.pendientes) : '') +
      '<div class="gr-v-sec"><h4>Fuentes</h4><div class="gr-v-enlaces">' + (c.fuentes || []).map(function (f) { return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">' + esc(f.t) + ' ↗</a>'; }).join('') +
      (c.video ? '<a href="' + esc(c.video.p === 'vimeo' ? 'https://vimeo.com/' + c.video.id : 'https://www.youtube.com/watch?v=' + c.video.id) + '" target="_blank" rel="noopener noreferrer">Abrir en ' + (c.video.p === 'vimeo' ? 'Vimeo' : 'YouTube') + ' ↗</a>' : '') + '</div></div>';
    d._origen = origen || document.activeElement;
    // Si el caso se abrió desde un módulo, al cerrarlo se vuelve al módulo
    d._modulo = null;
    if ($('fx-modulo').open) { d._modulo = V.modulo; var m = $('fx-modulo'); m._volver = true; m.close(); }
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    $('gr-v-cerrar').focus();
  }
  function cerrarCaso() { var d = $('gr-visor'); if (d.open) d.close(); $('gr-v-marco').innerHTML = ''; }

  /* ── Checklist del cortometraje (proyecto activo) ── */
  function pintarProyecto() {
    var f = $('fx-proy'), p = act();
    f.nombre.value = p.nombre; f.duracion.value = p.duracion; f.idioma.value = p.idioma; f.tecnica.value = p.tecnica; f.estado.value = p.estado;
    f.tipoObra.value = p.tipoObra; f.perfil.value = p.perfil; f.genero.value = p.genero; f.estilo.value = p.estilo; f.presupuesto.value = p.presupuesto; f.viaje.value = p.viaje;
    [].forEach.call(f.querySelectorAll('[name=obj]'), function (c) { c.checked = p.objetivos.indexOf(c.value) >= 0; });
    pintarDossier();
  }
  function pintarDossier() {
    var p = act();
    $('fx-dossier').innerHTML = DOSSIER.map(function (x) {
      var v = p.dossier[x[0]] || '', largo = x[2] > 300;
      return '<label class="fx-ancho">' + esc(x[1]) + ' <span class="fx-cuenta" data-cuenta="' + x[0] + '">' + v.length + '/' + x[2] + '</span>' +
        (largo ? '<textarea name="' + x[0] + '" maxlength="' + x[2] + '" rows="' + (x[2] > 1500 ? 6 : 3) + '">' + esc(v) + '</textarea>' : '<input name="' + x[0] + '" maxlength="' + x[2] + '" value="' + esc(v) + '" autocomplete="off">') +
        '<span class="fx-pista">' + esc(x[3]) + '</span></label>';
    }).join('');
  }
  function pintarResumen() {
    var p = act(), hechos = p.checks.length, pct = Math.round(hechos / CHECKS.length * 100);
    $('fx-proy-nombre').textContent = (p.nombre || 'Sin nombre') + ' · ' + p.tecnica;
    $('fx-pct').textContent = pct + '%';
    $('fx-pct').style.color = pct >= 80 ? '#34d399' : pct >= 50 ? '#fbbf24' : '#f43f5e';
    var b = $('fx-barra'); b.setAttribute('aria-valuenow', pct);
    b.firstElementChild.style.width = pct + '%';
    b.firstElementChild.style.background = pct >= 80 ? '#34d399' : pct >= 50 ? 'linear-gradient(90deg,#f59e0b,#34d399)' : 'linear-gradient(90deg,#f43f5e,#f59e0b)';
    $('fx-hechos').textContent = hechos; $('fx-pend').textContent = CHECKS.length - hechos;
    var l = delProyecto(E.activo);
  }
  function pintarChecks() {
    var cats = [], p = act();
    CHECKS.forEach(function (c) { if (cats.indexOf(c.cat) < 0) cats.push(c.cat); });
    var abierto = false;
    $('fx-checks').innerHTML = cats.map(function (cat, gi) {
      var items = CHECKS.filter(function (c) { return c.cat === cat; }), n = items.filter(function (c) { return p.checks.indexOf(c.id) >= 0; }).length;
      var abre = !abierto && n < items.length; if (abre) abierto = true;   // se abre el primer grupo pendiente
      return '<div class="fx-grupo fx-acc"><h3 class="fx-acc-hh"><button type="button" class="fx-acc-h" data-acc aria-expanded="' + abre + '" aria-controls="fx-g-' + gi + '"><span class="fx-acc-t">' + esc(cat) + '</span>' +
        '<span class="fx-acc-m fx-grupo-n' + (n === items.length ? ' lleno' : '') + '">' + n + '/' + items.length + '</span><span class="fx-chev" aria-hidden="true"></span></button></h3>' +
        '<div class="fx-acc-p" id="fx-g-' + gi + '"' + (abre ? '' : ' hidden') + '>' + items.map(function (c) {
          return '<label class="fx-item"><input type="checkbox" data-check="' + c.id + '"' + (p.checks.indexOf(c.id) >= 0 ? ' checked' : '') + '><span>' + esc(c.label) + '</span></label>';
        }).join('') + '</div></div>';
    }).join('');
  }

  /* ── Calendario de festivales ── */
  function filtrados() {
    var q = $('fx-q').value.trim().toLowerCase(), fav = $('fx-cb-fav').checked, abiertos = $('fx-cb-open').checked, st = $('fx-cb-st').checked;
    var ft = $('fx-f-tipo').value, fo = $('fx-f-obra').value, act2 = $('fx-cb-act').checked;
    var GRUPO = { festival: ['festival', 'premio'], industria: INDUSTRIA, juegos: ['showcase', 'competencia', 'jam'], plataforma: ['plataforma'] };
    return FESTS.filter(function (f) {
      if (ft && GRUPO[ft].indexOf(tipoDe(f)) < 0) return false;
      if (fo && obrasDe(f).indexOf(fo) < 0) return false;
      if (act2 && f.actividad === 'no_confirmado') return false;
      if (fav && E.favoritos.indexOf(f.id) < 0) return false;
      if (abiertos && f.status !== 'open') return false;
      if (st && !f.st) return false;
      if (V.filtros.length && !V.filtros.some(function (k) { return f.tags.indexOf(k) >= 0; })) return false;
      if (q && (f.n + ' ' + f.co + ' ' + f.ci + ' ' + f.cat + ' ' + f.tags.join(' ') + ' ' + (TIPOS_OP[tipoDe(f)] || '') + ' ' + (f.note || '')).toLowerCase().indexOf(q) < 0) return false;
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
      '<div class="fx-meta"><span class="fx-pill ' + st[1] + '">' + st[0] + '</span>' + nivel(f) + (f.st ? '<span class="fx-pill fx-stud">✓ Student</span>' : '') + extras(f) + '</div>' +
      (f.tags.length ? '<div class="fx-meta">' + f.tags.slice(0, 3).map(function (t) { var c = TAG_C[t] || ['rgba(255,255,255,.07)', '#c4c4dc']; return '<span class="fx-tag" style="--bg:' + c[0] + ';--c:' + c[1] + '">' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="fx-ccard-f"><div class="fx-dl">' + (plataforma(f) ? 'Plataforma' : 'Deadline: ' + esc(fecha(f.deadline) || f.dl)) + '<small>' + esc(f.co) + ' · ' + esc(f.fee) + (f.edicion ? ' · ' + esc(f.edicion) : '') + '</small></div>' + botonRuta(f) + '</div>' +
      (f.note && !compacta ? '<p class="fx-note">' + esc(f.note) + '</p>' : '') + verificacion(f, compacta) + '</article>';
  }
  function extras(f) {
    var t = tipoDe(f);
    return (t !== 'festival' && t !== 'plataforma' ? '<span class="fx-pill fx-tipo">' + TIPOS_OP[t] + '</span>' : '') +
      (f.actividad === 'abierta' ? '<span class="fx-pill fx-st-conf">Convocatoria abierta</span>' : f.actividad === 'no_confirmado' ? '<span class="fx-pill fx-st-nc">Actividad no confirmada</span>' : '');
  }
  function verificacion(f, compacta) {
    if (compacta || (!f.verificado && !f.fuente && !f.consultado)) return '';
    return '<p class="fx-verif">' + (f.verificado ? '✓ Verificado el ' + esc(fecha(f.verificado)) : f.consultado ? 'Fuente consultada el ' + esc(fecha(f.consultado)) + ' · fechas por confirmar' : 'Por verificar') +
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
    var out = $('fx-out'), total = l.length;
    // Se muestran 24 registros y «Mostrar más»: con los 217 la sección medía decenas de miles de píxeles
    var firma = [$('fx-q').value, $('fx-cb-fav').checked, $('fx-cb-open').checked, $('fx-cb-st').checked, $('fx-cb-act').checked, $('fx-f-tipo').value, $('fx-f-obra').value, V.filtros.join(','), V.vista].join('|');
    if (firma !== V.firma) { V.firma = firma; V.tope = TOPE_CAL; }
    l = l.slice(0, V.tope);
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
    out.insertAdjacentHTML('beforeend', '<div class="fx-mas"><p class="fx-mini" aria-live="polite">Mostrando ' + l.length + ' de ' + total + '</p>' +
      (total > l.length ? '<button class="fx-btn fx-ghost" type="button" data-mas>Mostrar ' + Math.min(TOPE_CAL, total - l.length) + ' más</button>' : '') + '</div>');
  }
  var TOPE_CAL = 24;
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
    V.filtros = []; $('fx-cb-fav').checked = $('fx-cb-open').checked = $('fx-cb-st').checked = $('fx-cb-act').checked = false; $('fx-q').value = ''; $('fx-f-tipo').value = $('fx-f-obra').value = '';
    pintarFiltros(); pintarCalendario();
    var idx = filtrados().map(function (f) { return f.id; }).indexOf(id);
    if (idx >= V.tope) { V.tope = Math.ceil((idx + 1) / TOPE_CAL) * TOPE_CAL; pintarCalendario(); }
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
    V.pf = ''; $('fx-pver').value = V.pver; pintarPostulaciones(); irATab('t-ppost');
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
    } else if (tipo === 'dossier') {
      bajar('dossier-' + base() + '.txt', textoDossier(p), 'text/plain');
    } else if (tipo === 'itinerario') {
      bajar('itinerario-' + base() + '.txt', 'ITINERARIO DE FESTIVALES — ' + (p.nombre || 'Proyecto sin nombre').toUpperCase() + '\n' + $('fx-itin-perfil').textContent + '\nGenerado el ' + fecha(hoy()) + ' con el directorio de la Ruta de festivales LAED. Confirma cada dato en la convocatoria oficial.\n\n' +
        itinerario(p).map(function (e, i) {
          var l = function (x) { var f = x.f; return '   · ' + f.n + ' (' + f.co + ') — nivel ' + f.lv + ' · prioridad ' + x.ev.prio[0].toLowerCase() + ' · costo ' + f.fee + ' · ' + (f.deadline ? 'deadline ' + fecha(f.deadline) : 'fecha ' + f.dl) + (f.estreno ? ' · estreno: ' + f.estreno : '') + (x.ev.razones.length ? '\n     Motivos: ' + x.ev.razones.join(', ') : '') + (f.url ? '\n     ' + f.url : ''); };
          return (i + 1) + '. ' + e.titulo.toUpperCase() + ' — ' + e.cuando + '\n   ' + e.porque + (e.accion ? '\n   → ' + e.accion : '') +
            (e.principales && e.principales.length ? '\n  Principales:\n' + e.principales.map(l).join('\n') : '') + (e.alternativas && e.alternativas.length ? '\n  Alternativas:\n' + e.alternativas.map(l).join('\n') : '');
        }).join('\n\n'), 'text/plain');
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

  function textoDossier(p) {
    var linea = function (t) { return t + '\n' + new Array(t.length + 1).join('─'); };
    return ['DOSSIER — ' + (p.nombre || 'PROYECTO SIN NOMBRE').toUpperCase(),
      [TIPOS_OBRA[p.tipoObra], p.tecnica, p.duracion, p.genero, p.idioma].filter(Boolean).join(' · '), ''].concat(DOSSIER.map(function (x) {
        return linea(x[1].toUpperCase()) + '\n' + ((p.dossier[x[0]] || '').trim() || '[Pendiente: ' + x[3] + ']') + '\n';
      })).join('\n');
  }
  /* Plantillas del curso: texto con {{campos}} del proyecto activo; «presupuesto» y «dossier» se calculan */
  function plantilla(id) {
    var t = (CURSO.plantillas || []).filter(function (x) { return x.id === id; })[0]; if (!t) return;
    var p = act();
    if (id === 'dossier') { bajar('dossier-' + base() + '.txt', textoDossier(p), 'text/plain'); return; }
    if (id === 'presupuesto') {
      var l = delProyecto(p.id);
      bajar('presupuesto-festivales-' + base() + '.csv', ['Festival,País,Estado,Deadline,Costo de referencia,Costo pagado USD,Viaje y acreditación USD (estimado),Notas'].concat(l.map(function (x) {
        var f = x.festival ? festival(x.festival) : null;
        return [x.nombre, x.pais, EST[x.estado][0], x.deadline, f ? f.fee : x.costo, x.costoUsd || '', '', x.notas].map(csv).join(',');
      }), ['"TOTAL","","","","",' + l.reduce(function (a, x) { return a + (x.costoUsd || 0); }, 0) + ',"",' + csv('Guía LAED: ' + PRESUPUESTO_GUIA[0] + '–' + PRESUPUESTO_GUIA[1] + ' USD por proyecto en inscripciones')]).join('\n'), 'text/csv');
      return;
    }
    var datos = { proyecto: p.nombre || '[Nombre del proyecto]', tecnica: p.tecnica, tipo: TIPOS_OBRA[p.tipoObra], duracion: p.duracion || '[Duración]', genero: p.genero || '[Género]',
      estilo: p.estilo || '[Estilo visual]', idioma: p.idioma || '[Idioma]', fecha: fecha(hoy()) };
    DOSSIER.forEach(function (x) { datos[x[0]] = (p.dossier[x[0]] || '').trim() || '[' + x[1] + ': pendiente]'; });
    var txt = String(t.texto || '').replace(/\{\{(\w+)\}\}/g, function (m, k) { return datos[k] != null ? datos[k] : m; });
    bajar(t.archivo || (id + '.txt'), txt, 'text/plain');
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
      if (t.hasAttribute('data-acc')) { var ab2 = t.getAttribute('aria-expanded') !== 'true'; abrirAcc(t, ab2); if (t.hasAttribute('data-etapa-curso') && VE) VE[t.getAttribute('data-etapa-curso')] = ab2; return; }
      if (t.hasAttribute('data-abrir-perfil')) { var pb = $('fx-perfil-b'); abrirAcc(pb, true); pb.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'start' }); pb.focus({ preventScroll: true }); return; }
      if (t.hasAttribute('data-lec')) { var sec = $(t.getAttribute('data-lec')); if (sec) { sec.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'start' }); var hh = sec.querySelector('h3'); hh.tabIndex = -1; hh.focus({ preventScroll: true }); } return; }
      if (t.hasAttribute('data-mas')) { var antes = $('fx-out').querySelectorAll('[id^="fest-"]').length; V.tope += TOPE_CAL; pintarCalendario(); var sig = $('fx-out').querySelectorAll('[id^="fest-"]')[antes]; if (sig) { var a3 = sig.querySelector('a,button'); if (a3) a3.focus(); } return; }
      if (t.hasAttribute('data-ir')) { irATab(t.getAttribute('data-ir')); return; }
      if (t.hasAttribute('data-ir-sec')) { irASeccion(t.getAttribute('data-ir-sec')); return; }
      if (t.hasAttribute('data-ir-fest')) { irAFestival(+t.getAttribute('data-ir-fest')); return; }
      if (t.hasAttribute('data-ir-post')) { irAPostulacion(t.getAttribute('data-ir-post')); return; }
      if (t.hasAttribute('data-ficha')) { abrirFicha(+t.getAttribute('data-ficha'), t); return; }
      if (t.hasAttribute('data-cerrar')) { cerrarFicha(); return; }
      if (t.hasAttribute('data-recargar-diferidos')) { cargarDiferidos(); return; }
      if (t.hasAttribute('data-modulo')) { abrirModulo(t.getAttribute('data-modulo'), t); return; }
      if (t.hasAttribute('data-cerrar-mod')) { $('fx-modulo').close(); return; }
      if (t.hasAttribute('data-accion-curso')) { accionCurso(t.getAttribute('data-accion-curso')); return; }
      if (t.hasAttribute('data-plantilla')) { plantilla(t.getAttribute('data-plantilla')); return; }
      if (t.hasAttribute('data-completar')) {
        var mid = t.getAttribute('data-completar'), k2 = E.curso.indexOf(mid);
        if (k2 < 0) E.curso.push(mid); else E.curso.splice(k2, 1);
        pintarCurso(); guardar(); abrirModulo(mid); var b2 = document.querySelector('[data-completar="' + mid + '"]'); if (b2) b2.focus(); return;
      }
      if (t.hasAttribute('data-caso')) { abrirCaso(t.getAttribute('data-caso'), t); return; }
      if (t.id === 'gr-v-cerrar') { cerrarCaso(); return; }
      if (t.hasAttribute('data-casos-tec')) { VC.tec = t.getAttribute('data-casos-tec'); pintarCasos(); var b3 = document.querySelector('[data-casos-tec="' + VC.tec + '"]'); if (b3) b3.focus(); return; }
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
    // Módulo y visor de casos: cerrar con clic fuera, detener el video y devolver el foco
    $('fx-modulo').addEventListener('click', function (e) { if (e.target === this) this.close(); });
    $('fx-modulo').addEventListener('close', function () {
      if (this._volver) { this._volver = false; return; }   // se cerró para mostrar un caso: el foco lo toma el visor
      var o = this._origen; this._origen = null; if (o && document.contains(o)) o.focus({ preventScroll: true });
    });
    $('gr-visor').addEventListener('click', function (e) { if (e.target === this) cerrarCaso(); });
    $('gr-visor').addEventListener('close', function () {
      $('gr-v-marco').innerHTML = '';
      if (this._modulo) { var mid = this._modulo, cid = this._origen && this._origen.getAttribute('data-caso'); this._modulo = null; abrirModulo(mid);
        var b = cid && document.querySelector('#fx-modulo [data-caso="' + cid + '"]'); if (b) b.focus(); return; }
      var o = this._origen; if (o && document.contains(o)) o.focus({ preventScroll: true });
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
      aviso('Proyecto creado. Completa su perfil aquí y verifica sus materiales en la Checklist.'); abrirAcc($('fx-perfil-b'), true);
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
      var p = act();
      if (c === 'obj') p.objetivos = [].map.call(this.querySelectorAll('[name=obj]:checked'), function (x) { return x.value; });
      else { var max = { nombre: 120, duracion: 40, idioma: 60, genero: 60, estilo: 80 }[c]; p[c] = max ? limpio(e.target.value, max) : e.target.value; }
      pintarResumen(); pintarProyectos();
      if (['tecnica', 'tipoObra', 'perfil', 'presupuesto', 'viaje', 'obj'].indexOf(c) >= 0) { pintarReco(); pintarItinerario(); pintarAlertas(); }
      guardar();
    });
    $('fx-dossier').addEventListener('input', function (e) {
      var c = e.target.name, x = DOSSIER.filter(function (d) { return d[0] === c; })[0]; if (!x) return;
      act().dossier[c] = e.target.value.replace(/[<>{}\\]/g, '').slice(0, x[2]);
      var k = this.querySelector('[data-cuenta="' + c + '"]'); if (k) k.textContent = act().dossier[c].length + '/' + x[2];
      guardar();
    });
    $('fx-dossier').addEventListener('submit', function (e) { e.preventDefault(); });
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
      var g = e.target.closest('.fx-grupo'), n = g.querySelectorAll('input:checked').length, tot = g.querySelectorAll('input').length, s = g.querySelector('.fx-grupo-n');
      s.textContent = n + '/' + tot; s.classList.toggle('lleno', n === tot);
      pintarResumen(); pintarAlertas(); guardar();
    });
    // Calendario
    var tq; $('fx-q').addEventListener('input', function () { clearTimeout(tq); tq = setTimeout(pintarCalendario, 150); });
    ['fx-cb-fav', 'fx-cb-open', 'fx-cb-st', 'fx-cb-act', 'fx-f-tipo', 'fx-f-obra'].forEach(function (id) { $(id).addEventListener('change', pintarCalendario); });
    $('fx-ruta-btn').addEventListener('click', function () {
      V.rutaAbierta = !V.rutaAbierta; $('fx-ruta').hidden = !V.rutaAbierta; this.setAttribute('aria-expanded', String(V.rutaAbierta)); pintarRuta();
    });
  }

  /* ── Arranque ── */
  function pintarTodo() { pintarProyecto(); pintarChecks(); pintarResumen(); pintarPanel(); pintarFiltros(); pintarUrgentes(); pintarCalendario(); pintarRuta(); pintarCurso(); }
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

  // Retrato que aún no está en el repositorio: se muestran las iniciales (sin manejadores en línea por la CSP)
  $('fx-tray-lista').addEventListener('error', function (e) {
    var im = e.target; if (im.tagName !== 'IMG') return; var f = im.parentNode, cr = f.closest('.fx-perfil').querySelector('.fx-credito'); f.classList.add('vacia'); im.remove(); if (cr) cr.remove();
  }, true);
  subnav(); tabs(); puntos(); eventos(); pintarCasos();
  (function () {   // arranque diferido del curso y los casos
    var go = function () { cargarDiferidos(); };
    if (document.readyState === 'complete') setTimeout(go, 200); else addEventListener('load', function () { setTimeout(go, 200); }, { once: true });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); go(); } }, { rootMargin: '900px 0px' });
      ['fx-curso-etapas', 'fx-casos-lista', 'fx-tray-lista'].forEach(function (id) { var el = $(id); if (el) io.observe(el); });
    }
  })();
  LAEDAuth.guard({
    titulo: 'Ruta de <span>festivales</span>',
    texto: 'Entra con tu cuenta de Comunidad LAED para consultar la guía de festivales, organizar las postulaciones de tus cortometrajes y armar tu ruta. Disponible para alumnos, ExLAED y profesores.',
    opciones: ['alumno', 'egresado', 'profesor'],
    onReady: iniciar
  });
})();
