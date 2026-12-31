/* ─────────────────────────────────────────────────────────────
   LAED · NAVEGACIÓN GLOBAL (laed-ui.js + laed-ui.css)
   Se usa en todas las páginas del sitio.

   1. Menú tipo hamburguesa: abre un panel lateral con las
      secciones de la página de admisiones agrupadas en 5 categorías
      desplegables (acordeón, una abierta a la vez) y las páginas de
      Comunidad LAED. Se abre con el botón .nav-menu (admisiones) o .c-menu
      (subpáginas). Cierra con Escape, con el botón ×, al tocar fuera
      o al elegir un enlace. Mantiene el foco dentro mientras está
      abierto y lo devuelve al botón al cerrar.
   2. Botón flotante "Volver al inicio": aparece al bajar una pantalla.
   3. Barras deslizables (.lu-desl): cualquier menú o fila de pestañas que no
      cabe a lo ancho muestra un degradado y una flecha en el lado donde hay
      más opciones, y centra la opción activa. Se aplica sola a DESLIZABLES y,
      para contenido que se pinta después, con LAEDUI.desliza(elemento, centrar).

   Para agregar una sección al menú, súmala al grupo que le toca en GRUPOS.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var yo = document.currentScript && document.currentScript.src || '';
  var RAIZ = yo.replace(/(codigo\/js\/)?laed-ui\.js(\?.*)?$/, '');
  var enInicio = !!document.getElementById('hero');
  var aqui = location.pathname.replace(/index\.html$/, '');   // p. ej. /ladd.udem/practicas/

  /* Secciones de la página de admisiones, agrupadas por lo que
     busca quien visita el sitio. [id, español, inglés] */
  var GRUPOS = [
    { id: 'carrera', es: 'La carrera', en: 'The program', des: 'Qué estudias, cómo aprendes y en qué trabajarás', den: 'What you study, how you learn and where you will work', items: [
      ['hero', 'Inicio', 'Home'],
      ['trayectorias', 'Trayectorias', 'Specializations'],
      ['estudios-section', 'Dónde trabajan los egresados', 'Where alumni work'],
      ['campo', 'Campo profesional', 'Career fields'],
      ['egresados', 'Historias de éxito', 'Success stories'],
      ['plan', 'Plan de estudios', 'Curriculum'],
      ['optativas', 'Optativas profesionales', 'Professional electives'],
      ['tools', 'Herramientas y campus', 'Tools & campus']] },
    { id: 'proyectos', es: 'Proyectos y experiencias', en: 'Projects & experiences', des: 'Lo que crean los alumnos y lo que viven fuera del aula', den: 'What students create and experience beyond the classroom', items: [
      ['destacados', 'Proyectos destacados', 'Featured projects'],
      ['galeria', 'Galería de alumnos', 'Student gallery'],
      ['tesis', 'Proyectos de evaluación final', 'Capstone projects'],
      ['parallax', 'PARALLAX · Festival internacional', 'PARALLAX · International festival'],
      ['internacional', 'Experiencias internacionales', 'International experiences']] },
    { id: 'logros', es: 'Logros y egresados', en: 'Achievements & alumni', des: 'Festivales, convenios y lo que opinan los alumnos', den: 'Festivals, agreements and what students say', items: [
      ['festivales', 'Festivales', 'Festivals'],
      ['convenios', 'Convenios y prácticas', 'Agreements & internships'],
      ['testimonios', 'Testimonios', 'Testimonials']] },
    { id: 'admision', es: 'Admisión', en: 'Admissions', des: '¿Es para ti? Perfiles, dudas frecuentes y solicitud', den: 'Is it for you? Profiles, FAQ and how to apply', items: [
      ['perfiles', 'Perfil de ingreso', 'Admission profile'],
      ['perfil-egreso', 'Perfil de egreso', 'Graduate profile'],
      ['faq', 'Todo lo que necesitas saber', 'Everything you need to know'],
      ['diffs', '8 razones para elegir esta carrera', '8 reasons to choose this program'],
      ['competencias', 'Competencias que desarrollarás', 'Skills you will develop'],
      ['cta-final', 'Solicitar información', 'Request information']] },
    { id: 'comunidad', es: 'Comunidad LAED', en: 'LAED Community', des: 'Plataforma para alumnos y egresados', den: 'Platform for students and alumni', items: [
      ['ecosistema', 'Comunidad LAED en esta página', 'LAED Community on this page']], paginas: true }
  ];
  /* Páginas de Comunidad LAED: [carpeta, español, inglés, para quién] */
  /* ── INTERRUPTOR DE COMUNIDAD LAED ──
     false = las páginas con acceso (Guías, Prácticas, Bolsa, ExLAED, Actualiza tus datos)
     están apagadas: el menú y la página principal las muestran como «Próximamente», sin enlace.
     Para encenderlas: publicar esas carpetas (rama comunidad-laed), activar Firebase
     (laed-firebase-config.js) y cambiar esto a true. */
  var COMUNIDAD_ACTIVA = true;   // paso 7: Comunidad abierta en laedudem.github.io (31/12/2026)
  /* Piloto y vista previa: en las direcciones propias de Firebase Hosting (comunidad-laed y
     comunidad-laed-pruebas) la Comunidad se enlaza; el acceso lo siguen cerrando la cuenta y las reglas.
     En laedudem.github.io manda el interruptor de arriba. */
  if (/^comunidad-laed(-pruebas)?\.(web\.app|firebaseapp\.com)$/.test(location.hostname)) COMUNIDAD_ACTIVA = true;
  /* Páginas que todavía no existen en esta rama: siguen como «Próximamente» aunque la Comunidad esté activa. */
  var SIN_PAGINA = /(^|\/)actualiza\//;
  var RUTA_PRIVADA = /(^|\/)(alumnos(\/(hardware|unreal-render|unreal-estructura))?|bolsa|practicas|festivales|exlaed|actualiza)\/(index\.html)?(#.*)?$/;

  /* 6.º dato true = página publicada: se enlaza aunque COMUNIDAD_ACTIVA sea false (el acceso lo cierra laed-auth.js) */
  var COMUNIDAD = [
    ['alumnos/', 'Guías y herramientas', 'Guides & tools', 'Alumnos'],
    ['alumnos/referencias/', 'Referencias de VFX', 'VFX references', 'Requiere cuenta', '', true],
    ['practicas/', 'Prácticas profesionales', 'Internships', 'Alumnos desde 7.º semestre'],
    ['festivales/', 'Ruta de festivales', 'Festival route', 'Alumnos, ExLAED y profesores'],
    ['bolsa/', 'Bolsa de trabajo', 'Job board', 'Solo ExLAED', 'egresado'],
    ['exlaed/', 'ExLAED', 'ExLAED', 'Egresados'],
    ['actualiza/', 'Actualiza tus datos', 'Update your details', 'Solo ExLAED', 'egresado']
  ];
  /* Páginas con perfil exclusivo (5.º dato): se ocultan si hay sesión de otro perfil.
     "Actualiza tus datos" y la Bolsa de trabajo son solo para ExLAED; a los alumnos actuales los administra la universidad
     y ellos usan Prácticas profesionales (desde 7.º semestre). */
  function sesion() { try { return window.LAEDAuth && LAEDAuth.current(); } catch (e) { return null; } }
  function visiblePara(c) { var s = sesion(); return !c[4] || !s || s.perfil === c[4] || Boolean(s.admin); }
  /* Administración: quien tiene nivel de administración (sin vista de prueba) ve siempre el acceso a su panel,
     en la barra de Comunidad y en el menú lateral. Los demás roles no lo ven; las páginas del panel y las reglas
     de Firestore siguen exigiendo la cuenta de administración. */
  function marcarAdmin() {
    var s = sesion(), es = !!(s && (s.admin === 'principal' || s.admin === 'auxiliar') && !s.prueba);
    document.querySelectorAll('.c-links').forEach(function (ul) {
      var li = ul.querySelector('[data-lu-admin]');
      if (es && !li) {
        li = document.createElement('li'); li.setAttribute('data-lu-admin', '');
        li.innerHTML = '<a href="' + esc(RAIZ + 'acceso/index.html') + '">' + (en() ? 'Admin' : 'Administración') + '</a>';
        ul.appendChild(li);
      } else if (!es && li) li.remove();
    });
    var g = panel.querySelector('#lu-g-comunidad');
    if (g) {
      var it = g.querySelector('[data-lu-admin]');
      if (es && !it) {
        it = document.createElement('li'); it.setAttribute('data-lu-admin', '');
        it.innerHTML = '<a href="' + esc(RAIZ + 'acceso/index.html') + '" class="lu-pag"><span>' + (en() ? 'Administration panel' : 'Panel de administración') + '</span><small>' + (en() ? 'Your account' : 'Tu cuenta') + '</small></a>';
        g.appendChild(it);
      } else if (!es && it) it.remove();
    }
  }
  function ocultarExclusivos() {
    marcarAdmin();
    COMUNIDAD.forEach(function (c) {
      if (visiblePara(c)) return;
      document.querySelectorAll('.c-links a[href$="' + c[0] + 'index.html"]').forEach(function (a) { var li = a.closest('li'); (li || a).hidden = true; });
    });
  }
  var SECCIONES = [];
  GRUPOS.forEach(function (g) { g.items.forEach(function (it) { SECCIONES.push(it); }); });
  var abierto = null;   // grupo desplegado en el menú

  function en() { return (document.documentElement.lang || 'es').slice(0, 2) === 'en'; }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Panel ── */
  var fondo = document.createElement('div');
  fondo.className = 'lu-fondo';
  var panel = document.createElement('div');
  panel.className = 'lu-panel';
  panel.id = 'lu-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'lu-titulo');
  panel.hidden = true; fondo.hidden = true;

  function grupoActual() {
    if (!enInicio) return 'comunidad';
    var g = GRUPOS.filter(function (g) { return g.items.some(function (it) { return it[0] === visible; }); })[0];
    return g ? g.id : 'carrera';
  }
  function pintar() {
    var E = en();
    if (!abierto) abierto = grupoActual();
    panel.innerHTML =
      '<div class="lu-top"><span class="lu-titulo" id="lu-titulo">' + (E ? 'Menu' : 'Menú') + '</span>' +
      '<button type="button" class="lu-x" aria-label="' + (E ? 'Close menu' : 'Cerrar menú') + '"><span aria-hidden="true">×</span></button></div>' +
      '<div class="lu-nav" role="navigation" aria-label="' + (E ? 'All sections' : 'Todas las secciones') + '">' +
        GRUPOS.map(function (g) {
          var items = g.items.filter(function (it) { return !enInicio || document.getElementById(it[0]); });
          var n = items.length + (g.paginas ? COMUNIDAD.filter(visiblePara).length : 0);
          var open = abierto === g.id;
          var lista = items.map(function (it) {
            var href = enInicio ? '#' + it[0] : RAIZ + 'index.html#' + it[0];
            return '<li><a href="' + esc(href) + '" data-sec="' + esc(it[0]) + '">' + esc(E ? it[2] : it[1]) + '</a></li>';
          }).join('') + (g.paginas ? COMUNIDAD.filter(visiblePara).map(function (c) {
            var actual = aqui.slice(-c[0].length - 1) === '/' + c[0];
            if ((!COMUNIDAD_ACTIVA && !c[5]) || SIN_PAGINA.test(c[0])) return '<li><span class="lu-pag lu-prox" aria-disabled="true"><span>' + esc(E ? c[2] : c[1]) + '</span><small>' + (E ? 'Coming soon' : 'Próximamente') + '</small></span></li>';
            return '<li><a href="' + esc(RAIZ + c[0] + 'index.html') + '" class="lu-pag"' + (actual ? ' aria-current="page"' : '') + '><span>' + esc(E ? c[2] : c[1]) + '</span><small>' + esc(E && c[5] ? 'Requires an account' : c[3]) + '</small></a></li>';
          }).join('') : '');
          return '<div class="lu-g' + (open ? ' open' : '') + '" role="group">' +
            '<h2 class="lu-gh"><button type="button" class="lu-gb" aria-expanded="' + open + '" aria-controls="lu-g-' + g.id + '" data-g="' + g.id + '">' +
              '<span class="lu-gt"><b>' + esc(E ? g.en : g.es) + '</b><small>' + esc(E ? g.den : g.des) + '</small></span>' +
              '<span class="lu-gn">' + n + '</span><i aria-hidden="true"></i></button></h2>' +
            '<ul class="lu-lista" id="lu-g-' + g.id + '"' + (open ? '' : ' hidden') + '>' + lista + '</ul></div>';
        }).join('') +
      '</div>';
    panel.querySelector('.lu-x').addEventListener('click', function () { cerrar(); });
    marcarSeccion(); marcarAdmin();
  }
  // Acordeón: un grupo abierto a la vez
  panel.addEventListener('click', function (e) {
    var b = e.target.closest('.lu-gb'); if (!b) return;
    var id = b.getAttribute('data-g');
    abierto = abierto === id ? '' : id;
    panel.querySelectorAll('.lu-gb').forEach(function (x) {
      var on = x.getAttribute('data-g') === abierto;
      x.setAttribute('aria-expanded', on ? 'true' : 'false');
      x.closest('.lu-g').classList.toggle('open', on);
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
    });
  });

  var boton = null, ultimo = null;
  function enfocables() { return [].slice.call(panel.querySelectorAll('a[href],button')).filter(function (x) { return x.offsetParent !== null; }); }
  function abrir(b, grupo) {
    boton = b; ultimo = document.activeElement;
    abierto = grupo || grupoActual();
    pintar();
    panel.hidden = false; fondo.hidden = false;
    document.documentElement.classList.add('lu-abierto');
    requestAnimationFrame(function () { panel.classList.add('on'); fondo.classList.add('on'); });
    document.querySelectorAll(grupo ? '[data-lu-grupo]' : '.nav-menu,.c-menu').forEach(function (x) { x.setAttribute('aria-expanded', 'true'); });
    setTimeout(function () { panel.querySelector('.lu-x').focus(); var g = panel.querySelector('.lu-g.open'); if (g && g.scrollIntoView) g.scrollIntoView({ block: 'nearest' }); }, 30);
  }
  function cerrar(sinFoco) {
    if (panel.hidden) return;
    panel.classList.remove('on'); fondo.classList.remove('on');
    document.documentElement.classList.remove('lu-abierto');
    document.querySelectorAll('.nav-menu,.c-menu,[data-lu-grupo]').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); });
    setTimeout(function () { panel.hidden = true; fondo.hidden = true; }, reduce ? 0 : 220);
    if (!sinFoco && (boton || ultimo)) (boton || ultimo).focus();
  }

  fondo.addEventListener('click', function () { cerrar(); });
  panel.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    var h = a.getAttribute('href');
    if (h.charAt(0) === '#') {
      var t = document.getElementById(h.slice(1));
      if (t) {
        e.preventDefault(); cerrar(true);
        setTimeout(function () {
          t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
          if (history.replaceState) history.replaceState(null, '', h);
          t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
        }, reduce ? 0 : 60);
      }
    } else { cerrar(true); }
  });
  document.addEventListener('keydown', function (e) {
    if (panel.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); return; }
    if (e.key === 'Tab') {
      var f = enfocables(); if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* Sección visible (solo en la página de admisiones) */
  var visible = '';
  function marcarSeccion() {
    if (!enInicio) return;
    panel.querySelectorAll('.lu-lista a[data-sec]').forEach(function (a) {
      if (a.getAttribute('data-sec') === visible) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }
  if (enInicio && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) { if (en.isIntersecting) { visible = en.target.id; marcarSeccion(); } });
    }, { rootMargin: '-45% 0px -50% 0px' });
    SECCIONES.forEach(function (s) { var el = document.getElementById(s[0]); if (el) io.observe(el); });
  }

  /* ── Volver al inicio ── */
  var arriba = document.createElement('button');
  arriba.type = 'button';
  arriba.className = 'lu-arriba';
  arriba.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/></svg>';
  function etiquetas() {
    var t = en() ? 'Back to top' : 'Volver al inicio';
    arriba.setAttribute('aria-label', t); arriba.title = t;
  }
  arriba.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    var destino = document.querySelector('.c-brand,.nav-logo a,.nav-logo') || document.body;
    if (destino.tabIndex < 0 && !destino.hasAttribute('tabindex')) destino.setAttribute('tabindex', '-1');
    setTimeout(function () { destino.focus({ preventScroll: true }); }, reduce ? 0 : 400);
  });
  var tic = false;
  function revisar() {
    tic = false;
    arriba.classList.toggle('on', window.scrollY > Math.max(480, window.innerHeight * 0.8));
  }
  window.addEventListener('scroll', function () { if (!tic) { tic = true; requestAnimationFrame(revisar); } }, { passive: true });

  /* Con Comunidad apagada, ningún enlace de la página lleva a una sección con acceso:
     se convierten en elementos informativos marcados «Próximamente». */
  function apagarComunidad() {
    if (!COMUNIDAD_ACTIVA) document.documentElement.classList.add('comunidad-off');
    [].forEach.call(document.querySelectorAll('a[href]'), function (a) {
      if (a.closest('#lu-panel')) return;
      var h = a.getAttribute('href');
      var r = h.replace(/^\.\//, '');
      if (COMUNIDAD_ACTIVA ? !SIN_PAGINA.test(r) : !RUTA_PRIVADA.test(r)) return;
      var d = document.createElement(a.classList.contains('eco-card') ? 'div' : 'span');
      d.className = a.className + ' laed-prox';
      d.setAttribute('aria-disabled', 'true');
      d.innerHTML = a.innerHTML;
      var go = d.querySelector('.eco-go');
      if (go) { go.removeAttribute('data-i18n'); go.setAttribute('data-i18n', '429'); go.textContent = en() ? 'Coming soon' : 'Próximamente'; }
      else { var b = document.createElement('small'); b.className = 'laed-prox-tag'; b.setAttribute('data-i18n', '429'); b.textContent = en() ? 'Coming soon' : 'Próximamente'; d.appendChild(document.createTextNode(' ')); d.appendChild(b); }
      a.replaceWith(d);
    });
  }

  /* ── Barras deslizables con indicador (Material 3 «scrollable tabs», Fluent 2 «overflow») ── */
  var DESLIZABLES = '.c-links,.fx-sub-links,.pp-tabs,.pd-tabs,.eco-tabs,.fx-tabs,#tabs[role=tablist],[data-desliza]';
  function activo(el) { return el.querySelector('[aria-current="page"],[aria-current="true"],[aria-current="location"],[aria-selected="true"],[aria-pressed="true"],.on,.activo'); }
  function centrar(el) {
    var a = activo(el); if (!a || el.scrollWidth <= el.clientWidth) return;
    var d = a.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - a.offsetWidth) / 2;
    el.scrollTo({ left: el.scrollLeft + d, behavior: reduce ? 'auto' : 'smooth' });
  }
  function bordes(el) {
    var w = el.parentNode; if (!w || !w.classList.contains('lu-desl')) return;
    var max = el.scrollWidth - el.clientWidth;
    w.classList.toggle('lu-mas-izq', el.scrollLeft > 4);
    w.classList.toggle('lu-mas-der', el.scrollLeft < max - 4);
  }
  function desliza(el, centra) {
    if (!el) return;
    if (!el.parentNode.classList.contains('lu-desl')) {
      var w = document.createElement('div'); w.className = 'lu-desl';
      el.parentNode.insertBefore(w, el); w.appendChild(el); el.classList.add('lu-desl-c');
      ['izq', 'der'].forEach(function (lado) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'lu-desl-b ' + lado; b.tabIndex = -1;   // el teclado recorre las opciones; la flecha es para ratón y toque
        b.setAttribute('aria-label', lado === 'izq' ? (en() ? 'Show previous options' : 'Ver opciones anteriores') : (en() ? 'Show more options' : 'Ver más opciones'));
        b.innerHTML = '<i aria-hidden="true"></i>';
        b.addEventListener('click', function () { el.scrollBy({ left: (lado === 'izq' ? -1 : 1) * el.clientWidth * 0.7, behavior: reduce ? 'auto' : 'smooth' }); });
        w.appendChild(b);
      });
      el.addEventListener('scroll', function () { bordes(el); }, { passive: true });
      if (window.ResizeObserver) new ResizeObserver(function () { bordes(el); }).observe(el);
      new MutationObserver(function () { bordes(el); }).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-current', 'aria-selected'] });
      // El elemento enfocado con el teclado siempre queda a la vista
      el.addEventListener('focusin', function (e) { if (e.target !== el) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    }
    bordes(el); if (centra) centrar(el);
  }
  function deslizables() {
    document.querySelectorAll(DESLIZABLES).forEach(function (el) { desliza(el, true); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { document.querySelectorAll('.lu-desl-c').forEach(function (el) { bordes(el); centrar(el); }); });
  }
  window.LAEDUI = { desliza: desliza };

  /* Palabras compuestas (precio-rendimiento, full-tower, 2014–2016, 9.2): el navegador las partía en el guion o el
     punto y quedaban mitad en un renglón y mitad en otro. Se envuelven en .gr-nb (white-space:nowrap) sin cambiar el
     texto. No toca código, comandos, campos ni botones. También corre sobre lo que las páginas pintan después. */
  var COMPUESTA = /[^\s]*(?:[\p{L}\p{N}°][-–.]|—)[\p{L}\p{N}][^\s]*/gu, HAY_COMPUESTA = /(?:[\p{L}\p{N}°][-–.]|—)[\p{L}\p{N}]/u;
  var NO_PARTIR_EXCLUYE = 'code,pre,kbd,samp,script,style,textarea,select,option,button,input,svg,.gr-nb,[contenteditable],.lu-panel';
  function noPartir(cont) {
    if (!cont || cont.nodeType !== 1 || cont.closest(NO_PARTIR_EXCLUYE)) return;
    var tw = document.createTreeWalker(cont, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      var p = n.parentElement;
      // En un contenedor flex o grid cada span sería un elemento aparte y cambiaría el acomodo: ahí no se toca
      return p && HAY_COMPUESTA.test(n.nodeValue) && !p.closest(NO_PARTIR_EXCLUYE) && !/flex|grid/.test(getComputedStyle(p).display) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    } });
    var nodos = []; while (tw.nextNode()) nodos.push(tw.currentNode);
    nodos.forEach(function (n) {
      var t = n.nodeValue, frag = document.createDocumentFragment(), ult = 0, m, cambia = false;
      COMPUESTA.lastIndex = 0;
      while ((m = COMPUESTA.exec(t))) {
        if (m[0].length > 24 || /^https?:|@|\//.test(m[0])) continue;   // direcciones y rutas largas sí pueden partirse
        cambia = true;
        frag.appendChild(document.createTextNode(t.slice(ult, m.index)));
        var s = document.createElement('span'); s.className = 'gr-nb'; s.textContent = m[0]; frag.appendChild(s);
        ult = m.index + m[0].length;
      }
      if (!cambia) return;
      frag.appendChild(document.createTextNode(t.slice(ult)));
      n.parentNode.replaceChild(frag, n);
    });
  }
  function vigilarCompuestas() {
    var raiz = document.body; noPartir(document.querySelector('main') || raiz);
    if (!window.MutationObserver) return;
    var cola = [], pendiente = false;
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (x) { if (x.nodeType === 1 && !x.classList.contains('gr-nb')) cola.push(x); else if (x.nodeType === 3 && x.parentElement) cola.push(x.parentElement); }); });
      if (pendiente || !cola.length) return;
      pendiente = true;
      requestAnimationFrame(function () { pendiente = false; var l = cola; cola = []; l.forEach(function (e) { if (e.isConnected) noPartir(e); }); });
    }).observe(raiz, { childList: true, subtree: true });
  }

  function montar() {
    vigilarCompuestas();
    apagarComunidad();
    deslizables();
    document.body.appendChild(fondo);
    document.body.appendChild(panel);
    document.body.appendChild(arriba);
    etiquetas(); revisar(); ocultarExclusivos();
    document.addEventListener('laed:sesion', ocultarExclusivos);
    document.querySelectorAll('.nav-menu,.c-menu').forEach(function (b) {
      b.setAttribute('aria-controls', 'lu-panel');
      b.setAttribute('aria-haspopup', 'dialog');
      b.addEventListener('click', function (e) { e.stopPropagation(); if (panel.hidden) abrir(b); else cerrar(); });
    });
    /* Accesos directos a un grupo del menú, p. ej. el botón «Comunidad» del encabezado */
    document.querySelectorAll('[data-lu-grupo]').forEach(function (b) {
      b.setAttribute('aria-controls', 'lu-panel');
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (panel.hidden) abrir(b, b.getAttribute('data-lu-grupo')); else cerrar(); });
    });
    // Idioma (página de admisiones): actualiza textos del menú y del botón
    new MutationObserver(function () { etiquetas(); if (!panel.hidden) pintar(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    window.addEventListener('resize', function () { if (!panel.hidden && window.innerWidth < 1) cerrar(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
