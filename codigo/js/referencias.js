/* LAED · Comunidad · Referencias de VFX (Guías y herramientas, página alumnos/referencias/index.html)
   El contenido vive en alumnos/referencias/referencias.json (ver LEEME.md en esa carpeta); este archivo solo lo dibuja:
   - filtros por medio, elemento, tipo de efecto, estilo, ámbito, estudio y obra, con el número de resultados de cada opción
   - elemento y ámbito suman opciones (fuego O agua); tipo de efecto las exige todas (explosión Y humo)
   - búsqueda por palabras: «explosión de fuego estilizada» se traduce a filtros con los sinónimos del JSON.
     Todo ocurre en el navegador; lo que se escribe no se envía a ningún servidor
   - ficha con video (YouTube se carga solo al abrirla), momentos marcados y anterior/siguiente
   - guardadas en este navegador (localStorage) y copia de la lista con enlaces
   - la dirección guarda los filtros: #medio=cine&elemento=fuego se puede compartir */
(function () {
  'use strict';
  /* Textos fijos en inglés: idioma.js los usa con las claves data-i18n de la página */
  window.LAED_EN = {
    'r-inicio': 'Admissions', 'r-com': 'LAED Community', 'r-guias': 'Guides & tools', 'r-aqui': 'VFX references', 'r-menu': 'Menu',
    'r-eye': 'LAED Community', 'r-eye2': 'Guides & tools · Visual library', 'r-salir': 'Sign out', 'r-saltar': 'Skip to the references',
    'r-pie': 'VFX references · Guides & tools · LAED Community · Universidad de Monterrey', 'r-volver': '← Back to Guides & tools',
    'r-tit': 'VFX <span>references</span>',
    'r-lead': 'Effects from published games, films, series and animation, shown by the studios and artists who made them, organized the way you would look for them in production: by element, type of effect and visual style. Use them to build your moodboard and study shape, color and timing before you simulate.',
    'r-buscar': 'Search references', 'r-ayuda': 'Combine words: element, effect, style or title.',
    'r-filtros': 'Filters', 'r-estilo': 'Visual style', 'r-elemento': 'Element', 'r-efecto': 'Type of effect', 'r-ambito': 'What it is for', 'r-estudio': 'Studio or artist', 'r-obra': 'Title',
    'r-limpiar': 'Clear all', 'r-guardadas': 'Saved', 'r-copiar': 'Copy list', 'r-mas': 'Show more',
    'r-nota': 'The videos belong to their authors and play from the original channel of each studio or artist. This is a study selection: always credit the source in your moodboard.'
  };

  var root = document.getElementById('refs'); if (!root || !window.fetch) return;
  function $(id) { return document.getElementById(id); }
  var busca = $('ref-q'), interp = $('ref-interp'), medios = $('ref-medios'), panel = $('ref-panel'), btnFiltros = $('ref-toggle');
  var grid = $('ref-grid'), estado = $('ref-estado'), vacio = $('ref-vacio'), limpiar = $('ref-limpiar'), mas = $('ref-mas');
  var btnGuard = $('ref-guardadas'), btnCopiar = $('ref-copiar'), aviso = $('ref-aviso'), modal = $('ref-modal');
  var CLAVE = 'laed-refs-guardadas', PASO = 24;
  var MULTI = ['elemento', 'efecto', 'estilo', 'ambito', 'estudio', 'obra'];
  var tax = {}, sinonimos = [], ignorar = {}, usados = {}, datos = [], porId = {}, lista = [], cuantos = PASO, actual = -1, origenId = null;
  var f = { medio: '', estilo: [], elemento: [], efecto: [], ambito: [], estudio: [], obra: [], q: '', guardadas: false };
  var consulta = { elemento: [], efecto: [], estilo: [], ambito: [], medio: [], texto: [] };
  var guard = leerGuardadas();

  function en() { return document.documentElement.lang === 'en'; }
  function T(es, ing) { return en() ? ing : es; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function loc(o, k) { return (en() && o[k + '_en']) || o[k] || ''; }
  function nombre(grupo, id) { var x = tax[grupo] && tax[grupo].filter(function (o) { return o.id === id; })[0]; return x ? T(x.es, x.en) : id; }
  function clave(t) { return norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function valores(d, grupo) { return grupo === 'obra' ? [clave(d.obra)] : grupo === 'estudio' ? [clave(d.canal)] : [].concat(d[grupo] || []); }
  function reloj(s) { return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function urlYT(d, t) { return 'https://www.youtube.com/watch?v=' + d.youtube + (t ? '&t=' + t + 's' : ''); }

  /* ── Guardadas ── */
  function leerGuardadas() { try { var a = JSON.parse(localStorage.getItem(CLAVE) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function alternar(id) {
    var i = guard.indexOf(id); if (i < 0) guard.push(id); else guard.splice(i, 1);
    try { localStorage.setItem(CLAVE, JSON.stringify(guard)); } catch (e) {}
    return i < 0;
  }
  function guardadasValidas() { return guard.filter(function (id) { return porId[id]; }); }

  /* ── Búsqueda: palabras → filtros; lo que no se reconoce se busca como texto ── */
  function interpretar(q) {
    var r = { elemento: [], efecto: [], estilo: [], ambito: [], medio: [], texto: [] };
    var s = ' ' + norm(q).replace(/[^a-z0-9ñ]+/g, ' ').trim() + ' ';
    sinonimos.forEach(function (x) {
      // admite plural: explosión / explosiones, rayo / rayos
      var re = new RegExp(' ' + x.t + '(?:e?s)? ', 'g');
      if (re.test(s)) { s = s.replace(re, '  '); if (r[x.g].indexOf(x.id) < 0) r[x.g].push(x.id); }
    });
    r.texto = s.split(/\s+/).filter(function (w) { return w && !ignorar[w]; });
    return r;
  }
  function pajar(d) {
    if (d._h) return d._h;
    var p = [d.titulo, d.titulo_en, d.obra, d.obra_en, d.canal, d.observa, d.observa_en];
    ['medio'].concat(MULTI).forEach(function (g) { valores(d, g).forEach(function (id) { var x = tax[g].filter(function (o) { return o.id === id; })[0]; if (x) p.push(x.es, x.en); }); });
    return (d._h = norm(p.join(' ')));
  }
  function pasaConsulta(d) {
    return ['elemento', 'estilo', 'ambito', 'medio'].every(function (g) { return !consulta[g].length || valores(d, g).some(function (v) { return consulta[g].indexOf(v) >= 0; }); }) &&
      consulta.efecto.every(function (v) { return valores(d, 'efecto').indexOf(v) >= 0; }) &&
      consulta.texto.every(function (w) { return pajar(d).indexOf(w) >= 0; });
  }
  /* saltar: grupo que no se toma en cuenta, para contar qué pasaría al elegir cada opción */
  function pasa(d, saltar) {
    if (f.guardadas && guard.indexOf(d.id) < 0) return false;
    if (saltar !== 'medio' && f.medio && d.medio !== f.medio) return false;
    if (!['estilo', 'elemento', 'ambito', 'estudio', 'obra'].every(function (g) { return saltar === g || !f[g].length || valores(d, g).some(function (v) { return f[g].indexOf(v) >= 0; }); })) return false;
    if (!f.efecto.every(function (v) { return valores(d, 'efecto').indexOf(v) >= 0; })) return false;
    return pasaConsulta(d);
  }
  function contar(g, id) { return datos.filter(function (d) { return pasa(d, g) && (!id || valores(d, g).indexOf(id) >= 0); }).length; }
  function hayFiltros() { return !!(f.medio || f.q || f.guardadas || MULTI.some(function (g) { return f[g].length; })); }

  /* ── Dirección ── */
  function leerDireccion() {
    var h = new URLSearchParams(/%3D/i.test(location.hash) ? decodeURIComponent(location.hash.slice(1)) : location.hash.slice(1));   // «Ir a una sección» de Guías codifica el signo =
    function valido(g, v) { return tax[g].some(function (o) { return o.id === v; }); }
    f.medio = valido('medio', h.get('medio')) ? h.get('medio') : '';
    MULTI.forEach(function (g) { f[g] = (h.get(g) || '').split(',').filter(function (v) { return valido(g, v); }); });
    f.q = h.get('q') || ''; busca.value = f.q; consulta = interpretar(f.q);
    return h.get('ref');
  }
  function escribirDireccion() {
    var h = new URLSearchParams();
    if (f.medio) h.set('medio', f.medio);
    MULTI.forEach(function (g) { if (f[g].length) h.set(g, f[g].join(',')); });
    if (f.q) h.set('q', f.q);
    if (modal.open && lista[actual]) h.set('ref', lista[actual].id);
    var s = h.toString().replace(/%2C/g, ',');
    history.replaceState(null, '', location.pathname + location.search + (s ? '#' + s : ''));
  }

  /* ── Dibujo ── */
  function pintarFiltros() {
    medios.innerHTML = [{ id: '', es: 'Todo', en: 'All' }].concat(tax.medio).map(function (o) {
      var n = contar('medio', o.id), on = f.medio === o.id;
      return '<button type="button" class="ref-medio" data-v="' + o.id + '" aria-pressed="' + on + '"' + (!n && !on ? ' disabled' : '') + '>' + esc(T(o.es, o.en)) + ' <span class="ref-n">' + n + '</span></button>';
    }).join('');
    MULTI.forEach(function (g) {
      $('ref-g-' + g).innerHTML = tax[g].filter(function (o) { return usados[g + ':' + o.id]; }).map(function (o) {
        var n = contar(g, o.id), on = f[g].indexOf(o.id) >= 0;
        return '<button type="button" class="ref-op" data-g="' + g + '" data-v="' + esc(o.id) + '" aria-pressed="' + on + '"' + (!n && !on ? ' disabled' : '') + '>' +
          (o.color ? '<i style="--c:' + esc(o.color) + '" aria-hidden="true"></i>' : '') + '<span>' + esc(T(o.es, o.en)) + '</span><span class="ref-n">' + n + '</span></button>';
      }).join('');
    });
    var activos = MULTI.reduce(function (s, g) { return s + f[g].length; }, 0);
    $('ref-activos').textContent = activos ? '(' + activos + ')' : '';
  }
  function tarjeta(d, k) {
    var g = guard.indexOf(d.id) >= 0, t = loc(d, 'titulo');
    return '<li class="ref-item"><button type="button" class="ref-card" data-k="' + k + '" data-id="' + esc(d.id) + '">' +
      '<span class="ref-media">' + vista(d) + '</span>' +
      '<span class="ref-datos etq"><span class="etq-tag">' + valores(d, 'elemento').map(function (e) { return esc(nombre('elemento', e)); }).join(' · ') + '</span>' +
      '<span class="etq-nombre">' + esc(t) + '</span><span class="etq-meta">' + esc(loc(d, 'obra')) + ' · ' + esc(nombre('medio', d.medio)) + '</span></span></button>' +
      '<button type="button" class="ref-guardar" data-id="' + esc(d.id) + '" aria-pressed="' + g + '" aria-label="' + esc(T('Guardar ', 'Save ') + t) + '">' + corazon() + '</button></li>';
  }
  // `cuadro` (1 a 3, opcional): fotograma del propio video que muestra mejor el efecto; sin él se usa la portada.
  function vista(d) { return '<img src="https://i.ytimg.com/vi/' + d.youtube + (d.cuadro ? '/hq' + d.cuadro : '/hqdefault') + '.jpg" alt="" loading="lazy" decoding="async">'; }
  function corazon() { return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3h12v18l-6-4.5L6 21z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'; }
  function pintar() {
    lista = datos.filter(function (d) { return pasa(d); });
    var vis = lista.slice(0, cuantos), n = guardadasValidas().length;
    grid.innerHTML = vis.map(tarjeta).join('');
    estado.textContent = lista.length + (lista.length === 1 ? T(' referencia', ' reference') : T(' referencias', ' references'));
    vacio.hidden = !!lista.length;
    vacio.textContent = f.guardadas && !n
      ? T('Aún no guardas referencias. Usa el marcador de cada tarjeta para reunirlas aquí.', 'You have not saved any references yet. Use the bookmark on each card to collect them here.')
      : T('Ninguna referencia cumple con todo. Quita un filtro o prueba con otra palabra.', 'No reference matches everything. Remove a filter or try another word.');
    mas.hidden = lista.length <= cuantos;
    limpiar.hidden = !hayFiltros();
    btnGuard.setAttribute('aria-pressed', f.guardadas); $('ref-nguard').textContent = n;
    btnCopiar.hidden = !(f.guardadas && n);
    var ent = []; ['medio', 'estilo', 'elemento', 'efecto', 'ambito'].forEach(function (g) { consulta[g].forEach(function (v) { ent.push(nombre(g, v)); }); });
    consulta.texto.forEach(function (w) { ent.push('«' + w + '»'); });
    interp.textContent = ent.length ? T('Buscando: ', 'Searching: ') + ent.join(' + ') : '';
    pintarFiltros(); escribirDireccion();
  }
  function cambiar() { cuantos = PASO; pintar(); }

  /* ── Ficha ── */
  var video = $('ref-video');
  function reproducir(d, t, auto) {
    var i = document.createElement('iframe');
    i.src = 'https://www.youtube-nocookie.com/embed/' + d.youtube + '?rel=0&playsinline=1' + (t ? '&start=' + t : '') + (auto ? '&autoplay=1' : '');
    i.title = loc(d, 'titulo') + ' · ' + loc(d, 'obra');
    i.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; i.allowFullscreen = true;
    i.referrerPolicy = 'strict-origin-when-cross-origin';   // YouTube pide el origen para permitir la reproducción
    video.replaceChildren(i);
  }
  function mostrar(k) {
    actual = (k + lista.length) % lista.length;
    var d = lista[actual]; reproducir(d, d.inicio || 0, false);
    $('ref-m-tag').textContent = loc(d, 'obra') + ' · ' + nombre('medio', d.medio);
    $('ref-m-tit').textContent = loc(d, 'titulo');
    $('ref-m-obs').textContent = loc(d, 'observa'); $('ref-m-obs').hidden = !d.observa;
    var mm = d.momentos || [];
    $('ref-m-mom').hidden = !mm.length;
    $('ref-m-mom').innerHTML = mm.length ? '<h3>' + T('Momentos para estudiar', 'Moments to study') + '</h3><ul>' + mm.map(function (m) {
      return '<li><button type="button" data-t="' + (+m.t) + '"><b>' + reloj(+m.t) + '</b><span>' + esc(T(m.es, m.en)) + '</span></button></li>'; }).join('') + '</ul>' : '';
    $('ref-m-tags').innerHTML = ['estilo', 'elemento', 'efecto', 'ambito'].map(function (g) {
      return valores(d, g).map(function (v) { return '<button type="button" data-g="' + g + '" data-v="' + esc(v) + '">' + esc(nombre(g, v)) + '</button>'; }).join(''); }).join('');
    $('ref-m-tags').setAttribute('aria-label', T('Ver más referencias de', 'See more references for'));
    $('ref-m-fuente').innerHTML = T('Fuente original: ', 'Original source: ') + esc(d.canal) + ' · <a href="' + urlYT(d, d.inicio) + '" target="_blank" rel="noopener noreferrer">' + T('Ver en YouTube', 'Watch on YouTube') + ' ↗</a>';
    pintarGuardarModal();
    $('ref-m-num').textContent = (actual + 1) + ' / ' + lista.length;
    modal.querySelectorAll('.ref-nav button').forEach(function (b) { b.hidden = lista.length < 2; });
    escribirDireccion();
  }
  function pintarGuardarModal() {
    var on = guard.indexOf(lista[actual].id) >= 0, b = $('ref-m-guardar');
    b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = T('Guardar', 'Save');
    if (on) b.querySelector('span').textContent = T('Guardada', 'Saved');
  }
  function abrir(k) { modal.showModal(); document.documentElement.classList.add('ref-abierta'); mostrar(k); modal.scrollTop = 0; $('ref-cerrar').focus(); }
  modal.addEventListener('close', function () {
    video.replaceChildren(); document.documentElement.classList.remove('ref-abierta');
    var id = origenId || (lista[actual] && lista[actual].id); origenId = null;
    if (actual >= cuantos) cuantos = Math.ceil((actual + 1) / PASO) * PASO;
    pintar();
    var c = [].filter.call(grid.querySelectorAll('.ref-card'), function (x) { return x.getAttribute('data-id') === id; })[0];
    (c || busca).focus();
  });
  $('ref-cerrar').addEventListener('click', function () { modal.close(); });
  $('ref-ant').addEventListener('click', function () { mostrar(actual - 1); });
  $('ref-sig').addEventListener('click', function () { mostrar(actual + 1); });
  modal.addEventListener('click', function (e) {
    if (e.target === modal) return modal.close();
    var m = e.target.closest('#ref-m-mom button'); if (m) { reproducir(lista[actual], +m.getAttribute('data-t'), true); modal.scrollTo({ top: 0 }); return; }
    var t = e.target.closest('#ref-m-tags button');
    if (t) { borrar(); f[t.getAttribute('data-g')] = [t.getAttribute('data-v')]; origenId = lista[actual].id; cuantos = PASO; actual = -1; modal.close(); }
  });
  modal.addEventListener('keydown', function (e) {
    if (lista.length < 2 || e.target.tagName === 'IFRAME') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); mostrar(actual - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); mostrar(actual + 1); }
  });
  $('ref-m-guardar').addEventListener('click', function () { alternar(lista[actual].id); pintarGuardarModal(); });

  /* ── Eventos ── */
  function borrar() { f.medio = ''; MULTI.forEach(function (g) { f[g] = []; }); f.q = ''; f.guardadas = false; busca.value = ''; consulta = interpretar(''); }
  medios.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    f.medio = b.getAttribute('data-v'); cambiar(); medios.querySelector('[data-v="' + f.medio + '"]').focus();
  });
  panel.addEventListener('click', function (e) {
    var b = e.target.closest('.ref-op'); if (!b) return;
    var g = b.getAttribute('data-g'), v = b.getAttribute('data-v'), i = f[g].indexOf(v);
    if (i < 0) f[g].push(v); else f[g].splice(i, 1);
    cambiar(); panel.querySelector('[data-g="' + g + '"][data-v="' + CSS.escape(v) + '"]').focus();
  });
  btnFiltros.addEventListener('click', function () { btnFiltros.setAttribute('aria-expanded', panel.classList.toggle('abierto')); });
  var espera;
  busca.addEventListener('input', function () { clearTimeout(espera); espera = setTimeout(function () { f.q = busca.value.trim(); consulta = interpretar(f.q); cambiar(); }, 160); });
  $('ref-form').addEventListener('submit', function (e) { e.preventDefault(); });
  limpiar.addEventListener('click', function () { borrar(); cambiar(); busca.focus(); });
  mas.addEventListener('click', function () { var d = cuantos; cuantos += PASO; pintar(); var c = grid.querySelectorAll('.ref-card')[d]; if (c) c.focus(); });
  btnGuard.addEventListener('click', function () { f.guardadas = !f.guardadas; cambiar(); });
  btnCopiar.addEventListener('click', function () {
    var txt = guardadasValidas().map(function (id) { var d = porId[id]; return loc(d, 'titulo') + ' · ' + loc(d, 'obra') + '\n' + urlYT(d, d.inicio); }).join('\n\n');
    var listo = function () { aviso.textContent = T('Lista copiada.', 'List copied.'); setTimeout(function () { aviso.textContent = ''; }, 4000); };
    var falla = function () { aviso.textContent = T('No se pudo copiar en este navegador.', 'This browser could not copy the list.'); };
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(listo, falla); else falla();
  });
  grid.addEventListener('click', function (e) {
    var g = e.target.closest('.ref-guardar');
    if (g) { var id = g.getAttribute('data-id'); g.setAttribute('aria-pressed', alternar(id)); if (f.guardadas) { pintar(); (grid.querySelector('.ref-guardar') || btnGuard).focus(); } else $('ref-nguard').textContent = guardadasValidas().length; return; }
    var c = e.target.closest('.ref-card'); if (c) abrir(+c.getAttribute('data-k'));
  });
  // Una miniatura que no carga deja el fondo de la tarjeta, no un ícono roto
  grid.addEventListener('error', function (e) { if (e.target.tagName === 'IMG') e.target.hidden = true; }, true);
  window.addEventListener('hashchange', function () { if (!datos.length || modal.open) return; var r = leerDireccion(); cambiar(); irA(r); });

  function irA(id) { var k = lista.indexOf(porId[id]); if (id && k >= 0) abrir(k); }
  function titulo() { document.title = T('Referencias de VFX · Comunidad LAED · UDEM', 'VFX references · LAED Community · UDEM'); }
  new MutationObserver(function () { titulo(); if (!datos.length) return; var abierto = modal.open; pintar(); if (abierto) mostrar(actual); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // Los datos se piden solo después de entrar (laed-auth.js)
  // En Firebase el listado es el catálogo «referencias» (solo con sesión); en demostración, el archivo local.
  function cargar() { LAEDAuth.catalogo('referencias', './referencias.json').then(function (j) {
    tax = j.clasificacion;
    // Obra y estudio se arman solos con los datos de cada referencia
    function lista2(campo) {
      var o = {}; j.referencias.forEach(function (d) { o[d[campo]] = d[campo + '_en'] || d[campo]; });
      return Object.keys(o).sort(function (x, y) { return x.localeCompare(y, 'es'); }).map(function (k) { return { id: clave(k), es: k, en: o[k] }; });
    }
    tax.obra = lista2('obra'); tax.estudio = lista2('canal');
    (j.ignorar || []).forEach(function (w) { ignorar[norm(w)] = 1; });
    ['medio', 'estilo', 'elemento', 'efecto', 'ambito'].forEach(function (g) { tax[g].forEach(function (o) {
      (o.sinonimos || []).concat(o.es, o.en).forEach(function (s) { s = norm(s).replace(/[^a-z0-9ñ]+/g, ' ').trim(); if (s) sinonimos.push({ t: s, g: g, id: o.id }); }); }); });
    sinonimos.sort(function (a, b) { return b.t.length - a.t.length; });
    datos = j.referencias.filter(function (d) { return d && d.id && d.titulo && /^[\w-]{11}$/.test(d.youtube || ''); });
    datos.forEach(function (d) { porId[d.id] = d; MULTI.forEach(function (g) { valores(d, g).forEach(function (v) { usados[g + ':' + v] = 1; }); }); });   // una opción aparece cuando tiene al menos una referencia
    var r = leerDireccion(); titulo(); pintar(); irA(r);
  }).catch(function () { estado.textContent = T('No se pudieron cargar las referencias. Recarga la página.', 'The references could not be loaded. Reload the page.'); }); }
  LAEDAuth.guard({
    titulo: 'Referencias <span>de VFX</span>', tituloEn: 'VFX <span>references</span>',
    texto: 'Ingresa con tu cuenta de Comunidad LAED para consultar la biblioteca.', textoEn: 'Sign in with your LAED Community account to browse the library.',
    opciones: ['alumno', 'egresado', 'profesor'], volver: '../index.html', onReady: function (ses) {
      // Barra de Comunidad: quién entró y salir (como en Guías y herramientas)
      var who = $('who'), out = $('out');
      if (who && ses) who.textContent = ses.correo + ' · ' + (LAEDAuth.perfiles[ses.perfil] || '');
      if (out) out.addEventListener('click', function () { LAEDAuth.signOut(); location.reload(); });
      cargar();
    }
  });
})();
