/* ─────────────────────────────────────────────────────────────
   LAED · RUTA DE FESTIVALES (festivales.js)
   Módulo de Comunidad LAED integrado desde laedudem/festivales_LAED.

   - Acceso: alumnos, ExLAED y profesores con sesión (LAEDAuth.guard).
   - Lo personal (datos del cortometraje, 30 puntos del checklist, festivales
     propios con su estado, favoritos y mi ruta) se guarda en Firestore, en
     festivales/{uid}: solo la persona dueña lo lee y lo escribe (reglas).
     En demostración y en la vista de prueba vive solo en esta pestaña.
   - Si en este navegador hay avance de la guía original (mismo sitio,
     laedudem.github.io), se importa una vez a la cuenta.
   - El calendario se lee de Firestore (festivales_catalogo, solo lo publicado), que el
     administrador mantiene en Administración › Festivales. Si aún no hay nada publicado,
     o en la demostración, se usa el calendario base (festivales-datos.js).
   - Sin manejadores en línea (CSP): todo con delegación de eventos.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var D = window.LAEDFestivalesDatos, FESTS = D.festivales, CHECKS = D.checks, ALIAS = D.alias || {}, ORIGEN = 'base';
  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function limpio(s, max) { return String(s || '').replace(/[<>{}\\]/g, '').trim().slice(0, max); }

  /* Valores y colores del original */
  var TECNICAS = ['2D', '3D', 'Stop Motion', 'Experimental', 'Mixta', 'Motion Design', 'VFX', 'Realtime'];
  var ESTADOS_CORTO = { 'en-produccion': 'En producción', 'en-postproduccion': 'En post-producción', listo: 'Listo para inscribir', 'en-ruta': 'En ruta de festivales', cerrada: 'Ruta cerrada' };
  var ESTADOS = { pendiente: ['Pendiente', '#60a5fa'], enviado: ['Enviado', '#fbbf24'], seleccionado: ['🎉 Seleccionado', '#34d399'], rechazado: ['Rechazado', '#f43f5e'] };
  var FILTROS = [['todo', 'Todos', '#7c3aed'], ['2D', '2D', '#7c3aed'], ['3D', '3D', '#2563eb'], ['Experimental', 'Experimental', '#f43f5e'], ['Arte Digital', 'Arte Digital', '#f59e0b'],
    ['Videojuegos', 'Videojuegos', '#10b981'], ['Estudiantil', 'Estudiantil', '#34d399'], ['Latinoamérica', 'LATAM', '#60a5fa'], ['México', 'México', '#fb7185']];
  var LV = { S: '#f43f5e', A: '#f59e0b', B: '#60a5fa', C: '#a78bfa' };
  var LV_BG = { S: 'rgba(244,63,94,.1)', A: 'rgba(245,158,11,.1)', B: 'rgba(37,99,235,.1)', C: 'rgba(109,40,217,.1)' };
  var TAG_C = { '2D': ['rgba(109,40,217,.2)', '#a78bfa'], '3D': ['rgba(37,99,235,.2)', '#60a5fa'], 'Experimental': ['rgba(244,63,94,.2)', '#fb7185'], 'Arte Digital': ['rgba(245,158,11,.2)', '#fbbf24'],
    'Videojuegos': ['rgba(16,185,129,.2)', '#34d399'], 'Estudiantil': ['rgba(16,185,129,.14)', '#34d399'], 'Latinoamérica': ['rgba(96,165,250,.14)', '#60a5fa'], 'México': ['rgba(244,63,94,.14)', '#fb7185'] };
  var ST = { open: ['Sin fecha fija', 'fx-st-open'], check: ['Ver convocatoria', 'fx-st-check'], confirmada: ['Fecha confirmada', 'fx-st-conf'] };
  var MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fecha(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? (+m[3]) + ' ' + MES_CORTO[+m[2] - 1] + ' ' + m[1] : ''; }
  function plataforma(f) { return f.cat === 'Plataforma'; }
  var MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  /* ── Estado personal ── */
  function vacio() { return { proyecto: { nombre: '', tecnica: '2D', duracion: '', idioma: 'Español / Spanish', estado: 'en-produccion' }, checks: [], propios: [], favoritos: [], ruta: [] }; }
  var E = vacio(), S = null, listo = false;
  var V = { vista: 'grid', filtros: [], rutaAbierta: false };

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
      var d = { proyecto: x.proyecto, checks: x.checks, propios: x.propios, favoritos: x.favoritos, ruta: x.ruta };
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
      Store.guardar(E).then(function () { aviso(S.demo ? 'Vista de demostración: tu avance se queda en esta pestaña.' : 'Guardado en tu cuenta.'); },
        function () { aviso('No se pudo guardar. Revisa tu conexión; lo intentaremos con tu siguiente cambio.', true); });
    }, 700);
  }
  function aviso(t, err) { var a = $('fx-guardado'); if (a) { a.textContent = t; a.classList.toggle('err', !!err); } }

  /* Normaliza lo leído (de la cuenta o del navegador) a lo que aceptan las reglas */
  function normal(x) {
    var n = vacio(); x = x || {};
    var p = x.proyecto || {};
    n.proyecto = { nombre: limpio(p.nombre, 120), tecnica: TECNICAS.indexOf(p.tecnica) >= 0 ? p.tecnica : '2D', duracion: limpio(p.duracion, 40),
      idioma: limpio(p.idioma, 60), estado: ESTADOS_CORTO[p.estado] ? p.estado : 'en-produccion' };
    var ids = CHECKS.map(function (c) { return c.id; });
    n.checks = (x.checks || []).filter(function (c, i, a) { return ids.indexOf(c) >= 0 && a.indexOf(c) === i; });
    n.propios = (x.propios || []).slice(0, 60).map(function (f) {
      return { id: limpio(f.id, 24) || String(Date.now()), nombre: limpio(f.nombre, 120), deadline: limpio(f.deadline, 40), fee: limpio(f.fee, 40),
        premiere: !!f.premiere, notas: limpio(f.notas, 300), estado: ESTADOS[f.estado] ? f.estado : 'pendiente' };
    }).filter(function (f) { return f.nombre; });
    var fid = FESTS.map(function (f) { return f.id; });
    var lista = function (l) { return (l || []).map(function (v) { return ALIAS[v] || v; }).filter(function (v, i, a) { return fid.indexOf(v) >= 0 && a.indexOf(v) === i; }).slice(0, 100); };
    n.favoritos = lista(x.favoritos); n.ruta = lista(x.ruta);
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
  function puntos() {
    document.querySelectorAll('#fx-decision td[data-p]').forEach(function (td) {
      var v = +td.getAttribute('data-p');
      td.innerHTML = '<span class="fx-puntos5" role="img" aria-label="' + v + ' de 5">' + [1, 2, 3, 4, 5].map(function (i) { return '<i' + (i <= v ? ' class="on"' : '') + '></i>'; }).join('') + '</span>';
    });
  }

  /* ── Checklist del cortometraje ── */
  function pintarProyecto() {
    var f = $('fx-proy'), p = E.proyecto;
    f.nombre.value = p.nombre; f.duracion.value = p.duracion; f.idioma.value = p.idioma; f.tecnica.value = p.tecnica; f.estado.value = p.estado;
  }
  function pintarResumen() {
    var hechos = E.checks.length, pct = Math.round(hechos / CHECKS.length * 100);
    $('fx-proy-nombre').textContent = (E.proyecto.nombre || 'Sin nombre') + ' — Preparación de materiales';
    $('fx-pct').textContent = pct + '%';
    $('fx-pct').style.color = pct >= 80 ? '#34d399' : pct >= 50 ? '#fbbf24' : '#f43f5e';
    var b = $('fx-barra'); b.setAttribute('aria-valuenow', pct);
    b.firstElementChild.style.width = pct + '%';
    b.firstElementChild.style.background = pct >= 80 ? '#34d399' : pct >= 50 ? 'linear-gradient(90deg,#f59e0b,#34d399)' : 'linear-gradient(90deg,#f43f5e,#f59e0b)';
    $('fx-hechos').textContent = hechos; $('fx-pend').textContent = CHECKS.length - hechos;
    $('fx-nfest').textContent = E.propios.length;
    $('fx-nsel').textContent = E.propios.filter(function (f) { return f.estado === 'seleccionado'; }).length;
  }
  function pintarChecks() {
    var cats = [];
    CHECKS.forEach(function (c) { if (cats.indexOf(c.cat) < 0) cats.push(c.cat); });
    $('fx-checks').innerHTML = cats.map(function (cat) {
      var items = CHECKS.filter(function (c) { return c.cat === cat; }), n = items.filter(function (c) { return E.checks.indexOf(c.id) >= 0; }).length;
      return '<div class="fx-grupo"><div class="fx-grupo-h"><h4>' + esc(cat) + '</h4><span class="' + (n === items.length ? 'lleno' : '') + '">' + n + '/' + items.length + '</span></div>' +
        items.map(function (c) {
          return '<label class="fx-item"><input type="checkbox" data-check="' + c.id + '"' + (E.checks.indexOf(c.id) >= 0 ? ' checked' : '') + '><span>' + esc(c.label) + '</span></label>';
        }).join('') + '</div>';
    }).join('');
  }
  function pintarPropios() {
    var ul = $('fx-propios');
    if (!E.propios.length) {
      ul.innerHTML = '<li class="fx-vacio"><big aria-hidden="true">🎬</big>Tu ruta de festivales está vacía<br><small>Usa el botón de arriba para comenzar a registrar festivales</small></li>';
    } else {
      ul.innerHTML = E.propios.map(function (f) {
        var e = ESTADOS[f.estado];
        return '<li class="fx-propio" style="--c:' + e[1] + '"><div><h4>' + esc(f.nombre) + (f.premiere ? ' <span class="fx-premiere">PREMIERE</span>' : '') + '</h4>' +
          '<p>' + [f.deadline && 'Deadline: ' + esc(f.deadline), f.fee && 'Fee: ' + esc(f.fee)].filter(Boolean).join(' · ') + '</p>' +
          (f.notas ? '<p>' + esc(f.notas) + '</p>' : '') + '</div>' +
          '<div class="fx-propio-acc"><label class="sr-only" for="st-' + esc(f.id) + '">Estado de ' + esc(f.nombre) + '</label>' +
          '<select id="st-' + esc(f.id) + '" data-estado="' + esc(f.id) + '">' + Object.keys(ESTADOS).map(function (k) {
            return '<option value="' + k + '"' + (k === f.estado ? ' selected' : '') + '>' + ESTADOS[k][0] + '</option>';
          }).join('') + '</select><button class="fx-x" type="button" data-quitar="' + esc(f.id) + '" aria-label="Quitar ' + esc(f.nombre) + ' de mi ruta">×</button></div></li>';
      }).join('');
    }
    pintarResumen();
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
  function nombre(f) { return f.url ? '<a href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">' + esc(f.n) + ' ↗</a>' : '<b>' + esc(f.n) + '</b>'; }
  function estrella(f) { var on = E.favoritos.indexOf(f.id) >= 0; return '<button class="fx-estrella" type="button" data-fav="' + f.id + '" aria-pressed="' + on + '" aria-label="Favorito: ' + esc(f.n) + '">' + (on ? '★' : '☆') + '</button>'; }
  function botonRuta(f, corto) { var on = E.ruta.indexOf(f.id) >= 0; return '<button class="fx-add" type="button" data-ruta="' + f.id + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Quitar de mi ruta: ' : 'Agregar a mi ruta: ') + esc(f.n) + '">' + (on ? (corto ? '✓' : '✓ En mi ruta') : (corto ? '+ ruta' : '+ Mi ruta')) + '</button>'; }
  function nivel(f) { return '<span class="fx-pill fx-nivel" style="--bg:' + LV_BG[f.lv] + ';--c:' + LV[f.lv] + '" title="Nivel ' + f.lv + '">' + f.lv + '</span>'; }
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
      '<span class="fx-pill ' + st[1] + '">' + st[0] + '</span><small>' + esc(plataforma(f) ? 'Plataforma' : (fecha(f.deadline) || f.dl)) + '</small><span>' + estrella(f) + botonRuta(f, true) + '</span></div>';
  }
  function pintarCalendario() {
    var l = filtrados();
    $('fx-s-total').textContent = l.length;
    $('fx-s-open').textContent = l.filter(function (f) { return f.status === 'open'; }).length;
    $('fx-s-st').textContent = l.filter(function (f) { return f.st; }).length;
    $('fx-s-free').textContent = l.filter(function (f) { return f.fee === 'gratis'; }).length;
    $('fx-s-ruta').textContent = E.ruta.length; $('fx-ruta-n').textContent = E.ruta.length;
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
    var items = FESTS.filter(function (f) { return E.ruta.indexOf(f.id) >= 0; });
    $('fx-ruta-l').innerHTML = items.length ? items.map(function (f) {
      return '<li>' + nivel(f) + '<b>' + esc(f.n) + '</b><small>' + esc(f.co) + '</small><button class="fx-x" type="button" data-ruta="' + f.id + '" aria-label="Quitar de mi ruta: ' + esc(f.n) + '">×</button></li>';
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
      var f = FESTS.filter(function (x) { return x.id === u.id; })[0]; if (!f) return '';
      return '<button type="button" data-ir-fest="' + f.id + '"><i style="background:' + LV[f.lv] + '"></i><span><b>' + esc(f.n) + '</b><small>' + esc(u.cuando) + '</small></span></button>';
    }).join('');
  }
  /* Lleva a la tarjeta del festival (el original solo bajaba al calendario) */
  function irAFestival(id) {
    var f = FESTS.filter(function (x) { return x.id === id; })[0];
    V.filtros = []; $('fx-cb-fav').checked = $('fx-cb-open').checked = $('fx-cb-st').checked = false; $('fx-q').value = '';
    pintarFiltros(); pintarCalendario();
    var c = $('fest-' + id); if (!c) return;
    c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    c.classList.remove('destacar'); void c.offsetWidth; c.classList.add('destacar');
    var a = c.querySelector('a,button'); if (a) a.focus({ preventScroll: true });
  }

  /* ── Exportar (mismos archivos que el original) ── */
  function bajar(nombreArch, contenido, tipo) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([contenido], { type: tipo + ';charset=utf-8' })); a.download = nombreArch;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }
  var csv = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
  var base = function () { return (E.proyecto.nombre || 'proyecto').replace(/[^\wáéíóúñü -]+/gi, '').trim().replace(/\s+/g, '-') || 'proyecto'; };
  function exportar(tipo) {
    var p = E.proyecto;
    if (tipo === 'resumen') {
      var hechos = E.checks.length;
      bajar('checklist-' + base() + '.txt', ['CHECKLIST DE RUTA DE FESTIVALES', 'Proyecto: ' + (p.nombre || 'Sin nombre'), 'Técnica: ' + p.tecnica + ' | Duración: ' + p.duracion + ' | Idioma: ' + p.idioma,
        'Progreso de materiales: ' + hechos + '/' + CHECKS.length + ' (' + Math.round(hechos / CHECKS.length * 100) + '%)', '\n=== MATERIALES ==='].concat(
        CHECKS.map(function (c) { return '[' + (E.checks.indexOf(c.id) >= 0 ? 'X' : ' ') + '] (' + c.cat + ') ' + c.label; }),
        ['\n=== FESTIVALES (' + E.propios.length + ') ==='],
        E.propios.map(function (f) { return '[' + f.estado.toUpperCase() + '] ' + f.nombre + ' | Deadline: ' + f.deadline + ' | Fee: ' + f.fee + (f.premiere ? ' | PREMIERE' : '') + (f.notas ? ' | ' + f.notas : ''); })).join('\n'), 'text/plain');
    } else if (tipo === 'propios') {
      bajar('festivales-' + base() + '.csv', ['Festival,Deadline,Fee,Status,Premiere'].concat(E.propios.map(function (f) { return [f.nombre, f.deadline, f.fee, f.estado, f.premiere ? 'Sí' : 'No'].map(csv).join(','); })).join('\n'), 'text/csv');
    } else if (tipo === 'calendario') {
      bajar('festivales-laed-udem.csv', 'Nombre,País,Ciudad,Categoría,Técnica,Nivel,Status,Deadline,Fee,Student,URL\n' + filtrados().map(function (f) {
        return [f.n, f.co, f.ci, f.cat, f.tags.join('|'), f.lv, f.status, f.dl, f.fee, f.st ? 'Sí' : 'No', f.url || ''].map(csv).join(',');
      }).join('\n'), 'text/csv');
    } else {
      var items = FESTS.filter(function (f) { return E.ruta.indexOf(f.id) >= 0; });
      if (tipo === 'ruta-txt') bajar('mi-ruta-festivales.txt', 'MI RUTA DE FESTIVALES — LAED UDEM\n\n' + items.map(function (f, i) {
        return (i + 1) + '. ' + f.n + '\n   País: ' + f.co + ' · ' + f.ci + '\n   Nivel: ' + f.lv + ' · Status: ' + f.status + '\n   Deadline: ' + f.dl + ' · Fee: ' + f.fee + '\n   ' + (f.url || '—') + '\n   ' + f.note;
      }).join('\n\n'), 'text/plain');
      else bajar('mi-ruta.csv', 'Nombre,País,Nivel,Status,Deadline,Fee,URL\n' + items.map(function (f) { return [f.n, f.co, f.lv, f.status, f.dl, f.fee, f.url || ''].map(csv).join(','); }).join('\n'), 'text/csv');
    }
  }

  /* ── Eventos (delegados) ── */
  function eventos() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest('button,[data-ir]'); if (!t) return;
      if (t.hasAttribute('data-imprimir')) { window.print(); return; }
      if (t.hasAttribute('data-exportar')) { exportar(t.getAttribute('data-exportar')); return; }
      if (t.hasAttribute('data-ir')) { irATab(t.getAttribute('data-ir')); return; }
      if (t.hasAttribute('data-ir-fest')) { irAFestival(+t.getAttribute('data-ir-fest')); return; }
      if (t.hasAttribute('data-filtro')) {
        var k = t.getAttribute('data-filtro');
        if (k === 'todo') V.filtros = []; else { var i = V.filtros.indexOf(k); if (i < 0) V.filtros.push(k); else V.filtros.splice(i, 1); }
        pintarFiltros(); pintarCalendario(); return;
      }
      if (t.hasAttribute('data-vista')) {
        V.vista = t.getAttribute('data-vista');
        document.querySelectorAll('[data-vista]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); });
        pintarCalendario(); return;
      }
      if (t.hasAttribute('data-fav')) { alternar(E.favoritos, +t.getAttribute('data-fav'), t); return; }
      if (t.hasAttribute('data-ruta')) { alternar(E.ruta, +t.getAttribute('data-ruta'), t); pintarRuta(); return; }
      if (t.hasAttribute('data-quitar')) {
        var id = t.getAttribute('data-quitar'), f = E.propios.filter(function (x) { return x.id === id; })[0];
        if (f && confirm('¿Quitar «' + f.nombre + '» de tu ruta?')) { E.propios = E.propios.filter(function (x) { return x.id !== id; }); pintarPropios(); guardar(); }
      }
    });
    function alternar(lista, id, boton) {
      var i = lista.indexOf(id); if (i < 0) lista.push(id); else lista.splice(i, 1);
      var foco = boton && boton.getAttribute('data-fav') ? '[data-fav="' + id + '"]' : '[data-ruta="' + id + '"]';
      var enCal = boton && boton.closest('#fx-out');
      pintarCalendario(); guardar();
      if (enCal) { var b = document.querySelector('#fx-out ' + foco); if (b) b.focus(); }
    }
    // Datos del proyecto
    $('fx-proy').addEventListener('input', function (e) {
      var c = e.target.name; if (!c) return;
      var max = { nombre: 120, duracion: 40, idioma: 60 }[c];
      E.proyecto[c] = max ? limpio(e.target.value, max) : e.target.value;
      pintarResumen(); guardar();
    });
    $('fx-proy').addEventListener('submit', function (e) { e.preventDefault(); });
    $('fx-reiniciar').addEventListener('click', function () {
      if (!confirm('¿Reiniciar el proyecto? Se borran los datos del corto, el checklist y tus festivales propios. Tus favoritos y tu ruta del calendario se conservan.')) return;
      var v = vacio(); E.proyecto = v.proyecto; E.checks = []; E.propios = [];
      pintarProyecto(); pintarChecks(); pintarPropios(); guardar();
    });
    // Materiales
    $('fx-checks').addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-check'); if (!id) return;
      var i = E.checks.indexOf(id); if (e.target.checked && i < 0) E.checks.push(id); else if (!e.target.checked && i >= 0) E.checks.splice(i, 1);
      var g = e.target.closest('.fx-grupo'), n = g.querySelectorAll('input:checked').length, tot = g.querySelectorAll('input').length, s = g.querySelector('.fx-grupo-h span');
      s.textContent = n + '/' + tot; s.classList.toggle('lleno', n === tot);
      pintarResumen(); guardar();
    });
    // Festivales propios
    $('fx-agregar').addEventListener('click', function () {
      var f = $('fx-nuevo'), abrir = f.hidden;
      f.hidden = !abrir; this.setAttribute('aria-expanded', String(abrir)); this.textContent = abrir ? '✕ Cancelar' : '+ Agregar festival';
      if (abrir) f.nombre.focus();
    });
    $('fx-nuevo').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = this, n = limpio(f.nombre.value, 120);
      if (!n) { $('fx-nuevo-err').textContent = 'Escribe el nombre del festival.'; f.nombre.focus(); return; }
      if (E.propios.length >= 60) { $('fx-nuevo-err').textContent = 'Llegaste al máximo de 60 festivales en tu ruta.'; return; }
      $('fx-nuevo-err').textContent = '';
      E.propios.push({ id: Date.now().toString(), nombre: n, deadline: limpio(f.deadline.value, 40), fee: limpio(f.fee.value, 40), premiere: f.premiere.checked, notas: limpio(f.notas.value, 300), estado: 'pendiente' });
      f.reset(); f.hidden = true; $('fx-agregar').setAttribute('aria-expanded', 'false'); $('fx-agregar').textContent = '+ Agregar festival';
      pintarPropios(); guardar(); $('fx-agregar').focus();
    });
    $('fx-propios').addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-estado'); if (!id) return;
      E.propios.forEach(function (f) { if (f.id === id) f.estado = e.target.value; });
      pintarPropios(); guardar();
      var s = $('st-' + id); if (s) s.focus();
    });
    // Calendario
    var tq; $('fx-q').addEventListener('input', function () { clearTimeout(tq); tq = setTimeout(pintarCalendario, 150); });
    ['fx-cb-fav', 'fx-cb-open', 'fx-cb-st'].forEach(function (id) { $(id).addEventListener('change', pintarCalendario); });
    $('fx-ruta-btn').addEventListener('click', function () {
      V.rutaAbierta = !V.rutaAbierta; $('fx-ruta').hidden = !V.rutaAbierta; this.setAttribute('aria-expanded', String(V.rutaAbierta)); pintarRuta();
    });
  }

  /* ── Arranque ── */
  function pintarTodo() { pintarProyecto(); pintarChecks(); pintarPropios(); pintarFiltros(); pintarUrgentes(); pintarCalendario(); pintarRuta(); }
  function iniciar(s) {
    S = s;
    $('who').textContent = s.correo + ' · ' + LAEDAuth.perfiles[s.perfil];
    $('out').addEventListener('click', function () { LAEDAuth.signOut(); location.reload(); });
    pintarOrigen(); pintarTodo();
    aviso('Cargando tu avance…');
    cargarCatalogo(s).then(function () { pintarOrigen(); pintarTodo(); return Store.iniciar(s); }).then(function (guardado) {
      if (guardado) { E = normal(guardado); listo = true; pintarTodo(); aviso(s.demo ? 'Vista de demostración: tu avance se queda en esta pestaña.' : 'Tu avance está guardado en tu cuenta.'); return; }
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
    texto: 'Entra con tu cuenta de Comunidad LAED para consultar la guía de festivales, llevar el checklist de tu cortometraje y armar tu ruta. Disponible para alumnos, ExLAED y profesores.',
    opciones: ['alumno', 'egresado', 'profesor'],
    onReady: iniciar
  });
})();
