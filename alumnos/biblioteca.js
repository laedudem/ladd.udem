/* ─────────────────────────────────────────────────────────────
   LAED · BIBLIOTECA DE ALUMNOS  (alumnos/biblioteca.js)
   Lee biblioteca.json y arma la navegación por disciplina y por
   software. Para agregar contenido NO hace falta tocar este archivo:
   ver alumnos/CONTRIBUIR.md.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var TIPOS = { guia: 'Guía', tutorial: 'Tutorial', video: 'Video corto', repositorio: 'Repositorio', documentacion: 'Documentación', biblioteca: 'Biblioteca visual' };
  var NIVEL = { basico: 'Básico', intermedio: 'Intermedio', avanzado: 'Avanzado', todos: 'Todos los niveles' };
  var B = null;
  var CATS_SW = [];   // categorías de software (img/software/catalogo.json)
  var S = { eje: 'd', cat: 'todo', tipo: '', q: '' };
  /* Recursos que publican los profesores autorizados (recursos-profes.js): se suman a la biblioteca con su disciplina
     y su software, y se abren en la ventana de «Recursos de profesores». */
  var PROF = [];
  var DIS_PROF = { 'Modelado 3D': 'modelado', 'Texturizado y materiales': 'texturizado', 'Iluminación 3D': 'render', 'Animación 3D': 'animacion3d',
    'Arte conceptual': 'concept', 'Animación 2D': 'animacion2d', 'Storyboard': 'animacion2d', 'Game Art / 3D videojuegos': 'videojuegos',
    'Unreal Engine': 'videojuegos', 'Rigging': 'rigging', 'Character FX': 'fx', 'FX / VFX': 'fx' };
  var TIPO_PROF = { guia: 'guia', tutorial: 'tutorial', video: 'video', documento: 'documentacion', plantilla: 'documentacion', docente: 'documentacion' };
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(adobe|autodesk|maxon|sidefx)\s+/, '').replace(/\s+\d+$/, '').trim(); }
  function deProfesores(x) {
    var s = x.software && B ? (B.software || []).filter(function (w) { var a = norm(w.nombre), b = norm(x.software); return a && b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0); })[0] : null;
    var E = x.estructura && window.LAEDRecursosProfes ? LAEDRecursosProfes.ESTRUCTURA[x.estructura] : null;
    var f = x.actualizado && x.actualizado.toDate ? x.actualizado.toDate() : null;
    return { profe: x.id, titulo: x.titulo, resumen: x.resumen || '', autor: x.autorNombre || 'Profesor de LAED',
      tipo: E ? (x.estructura === 'capitulos' ? 'tutorial' : 'guia') : (TIPO_PROF[x.tipo] || 'guia'),
      estructura: E ? E.nombre : '', partes: x.partes || 0, partesNombre: E ? E.partes : '', hechas: x.hechas || 0,
      disciplinas: DIS_PROF[x.disciplina] ? [DIS_PROF[x.disciplina]] : [], software: s ? [s.id] : [],
      actualizado: f ? f.toISOString().slice(0, 10) : '', ts: f ? f.getTime() : 0 };
  }
  function todos() { return B ? B.recursos.concat(PROF) : PROF; }
  document.addEventListener('laed:recursos-profes', function () {
    PROF = window.LAEDRecursosProfes ? LAEDRecursosProfes.publicados().map(deProfesores) : [];
    if (B && $('res')) { render(); nuevos(); }
  });

  /* Lo más reciente que publican los profesores: siempre arriba, antes de las guías destacadas del catálogo */
  var NUEVOS = 4;
  function nuevos() {
    var sec = $('nuevos'); if (!sec) return;
    var l = PROF.slice().sort(function (a, b) { return b.ts - a.ts; }).slice(0, NUEVOS);
    sec.hidden = !l.length;
    var nav = document.querySelector('[data-nuevos]'); if (nav) nav.hidden = !l.length;
    $('nuevos-grid').innerHTML = l.map(function (r) {
      return '<article class="feat-card feat-profe"><div class="meta"><span class="tag t">' + esc(r.estructura || TIPOS[r.tipo] || 'Recurso') + '</span>' +
        (r.partes ? '<span class="tag">' + r.partes + ' ' + esc(r.partesNombre) + '</span>' : '') + '</div>' +
        '<h3>' + esc(r.titulo) + '</h3>' + (r.resumen ? '<p>' + esc(r.resumen) + '</p>' : '') +
        '<div class="by">' + esc(r.autor) + (r.actualizado ? ' · ' + esc(fecha(r.actualizado)) : '') + '</div>' +
        '<div class="go-row"><button class="go" type="button" data-profe="' + esc(r.profe) + '">' + (r.partes ? (r.hechas && r.hechas < r.partes ? 'Continuar' : 'Abrir guía') : 'Ver recurso') + '</button></div></article>';
    }).join('');
    $('nuevos-n').textContent = PROF.length > l.length ? 'Ver los ' + PROF.length + ' recursos de profesores' : 'Ver todos los recursos de profesores';
  }

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) {
    u = String(u || '');
    if (/^https:\/\//i.test(u)) return u;
    if (/^(\.\/|\.\.\/)?[\w\-./]+$/.test(u) && u.indexOf('..') <= 3) return u;   // rutas internas del sitio
    return '';
  }
  /* Las guías de LAED integradas en Comunidad (rutas internas) se abren en la misma pestaña; lo externo, en una nueva */
  function destino(u) { return /^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : ''; }
  function sw(id) { return B.software.filter(function (s) { return s.id === id; })[0]; }
  function dis(id) { return B.disciplinas.filter(function (d) { return d.id === id; })[0]; }
  function fecha(s) { if (!s) return ''; var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('es-MX', { month: 'short', year: 'numeric' }); }

  function texto(r) {
    return [r.titulo, r.resumen, r.autor].concat((r.secciones || []).map(function (s) { return s.titulo; }))
      .concat((r.software || []).map(function (i) { var s = sw(i); return s ? s.nombre : ''; }))
      .concat((r.disciplinas || []).map(function (i) { var d = dis(i); return d ? d.nombre : ''; }))
      .join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function filtrar() {
    var q = S.q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    return todos().filter(function (r) {
      if (S.cat !== 'todo') {
        var lista = S.eje === 'd' ? r.disciplinas : r.software;
        if ((lista || []).indexOf(S.cat) < 0) return false;
      }
      if (S.tipo && r.tipo !== S.tipo) return false;
      if (q && texto(r).indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) {
      if (!!a.profe !== !!b.profe) return a.profe ? -1 : 1;
      return a.profe ? b.ts - a.ts : (b.actualizado || '').localeCompare(a.actualizado || '');
    });
  }
  function cuenta(eje, id) {
    return todos().filter(function (r) { return ((eje === 'd' ? r.disciplinas : r.software) || []).indexOf(id) >= 0; }).length;
  }

  function logos(r) {
    return (r.software || []).map(function (i) {
      var s = sw(i); if (!s) return '';
      return s.logo ? '<img src="' + esc(s.logo) + '" alt="' + esc(s.nombre) + '" title="' + esc(s.nombre) + '" loading="lazy">'
                    : '<span class="sw-mono" title="' + esc(s.nombre) + '">' + esc(LAEDSoftware.iniciales(s.nombre)) + '</span>';
    }).join('');
  }
  function icono(c) { return S.eje === 's' ? LAEDSoftware.icono(c) : ''; }
  /* Documentación oficial por software → módulo → enlace (img/software/catalogo.json) */
  var ICO_CANAL = { youtube: '▶', video: '▶', web: '↗' };
  var TXT_CANAL = { youtube: 'YouTube', video: 'Video', web: 'Sitio oficial' };
  function panelDocs(s, compacto) {
    var gen = safeUrl(s.documentacion), mods = s.modulos || [], can = s.canales || [];
    if (!gen && !mods.length && !can.length) return '';
    var lista = function (items, canal) {
      return '<ul class="docs-mods' + (canal ? ' docs-canales' : '') + '">' + items.map(function (m) {
        var t = canal ? (m.tipo || 'youtube') : '';
        return '<li><a href="' + esc(m.url) + '" target="_blank" rel="noopener noreferrer"' + (canal ? ' data-tipo="' + esc(t) + '"' : '') + '>' +
          (canal ? '<small>' + esc(TXT_CANAL[t] || 'Enlace') + '</small>' : '') +
          '<b>' + esc(m.es) + '</b><span>' + esc(m.detalle || m.en || '') + '</span><i aria-hidden="true">' + (canal ? (ICO_CANAL[t] || '↗') : '↗') + '</i></a></li>';
      }).join('') + '</ul>';
    };
    return '<div class="docs' + (compacto ? ' docs-c' : '') + '">' +
      (gen || mods.length ? '<div class="docs-h"><span class="docs-l">Documentación oficial</span>' +
        (gen ? '<a class="docs-gen" href="' + esc(gen) + '" target="_blank" rel="noopener noreferrer">Guía general de ' + esc(s.nombre) + ' ↗</a>' : '') + '</div>' : '') +
      (mods.length ? lista(mods) : '') +
      (can.length ? '<div class="docs-h"><span class="docs-l">Canales oficiales y videos</span></div>' + lista(can, true) : '') +
      '</div>';
  }
  function cuentaDocs(s) {
    var m = (s.modulos || []).length, c = (s.canales || []).length, t = [];
    if (m) t.push(m + (m === 1 ? ' módulo' : ' módulos'));
    if (c) t.push(c + (c === 1 ? ' canal' : ' canales'));
    return t.join(' · ');
  }
  /* Directorio agrupado por categoría (las de catalogo.json) → software → módulos y canales */
  function directorioDocs() {
    var tiene = function (s) { return (s.modulos || []).length || (s.canales || []).length; };
    var primero = true;
    var html = CATS_SW.map(function (c) {
      var sws = B.software.filter(function (s) { return s.categoria === c.id && tiene(s); });
      if (!sws.length) return '';
      return '<div class="docs-cat"><h3 class="docs-cat-t">' + esc(c.es) + '</h3>' + sws.map(function (s) {
        var abierto = primero; primero = false;
        return '<details class="docs-sw"' + (abierto ? ' open' : '') + ' id="docs-' + esc(s.id) + '"><summary>' + LAEDSoftware.icono(s) + '<span class="docs-sw-n">' + esc(s.nombre) + '</span>' +
          '<em>' + cuentaDocs(s) + '</em></summary>' + panelDocs(s) + '</details>';
      }).join('') + '</div>';
    }).join('');
    var sin = B.software.filter(function (s) { return !tiene(s) && safeUrl(s.documentacion); });
    $('docsdir').innerHTML = html + (sin.length ? '<p class="docs-otros"><span>Guía general:</span> ' + sin.map(function (s) {
      return '<a href="' + esc(s.documentacion) + '" target="_blank" rel="noopener noreferrer">' + esc(s.nombre) + ' ↗</a>';
    }).join('') + '</p>' : '');
  }
  function catNombre(id) { var c = CATS_SW.filter(function (x) { return x.id === id; })[0]; return c ? c.es : ''; }

  /* Une el catálogo de software (con logos automáticos) con los ids que ya
     usan los recursos de biblioteca.json. Un logo nuevo en img/software/
     aparece aquí sin tocar código. */
  function unirSoftware(cat) {
    CATS_SW = cat.categorias;
    var base = B.software || [];
    var lista = cat.software.map(function (c) {
      var b = base.filter(function (x) { return (x.slug || x.id) === c.slug; })[0] || {};
      return { id: b.id || c.slug, slug: c.slug, nombre: c.nombre || b.nombre, categoria: c.categoria,
        logo: c.logo || null, documentacion: b.documentacion || c.documentacion || '', descripcion: b.descripcion || c.es || '',
        modulos: (c.modulos || []).filter(function (m) { return safeUrl(m.url); }),
        canales: (c.canales || []).filter(function (m) { return safeUrl(m.url); }) };
    });
    base.forEach(function (b) { if (!lista.some(function (x) { return x.id === b.id; })) lista.push(b); });
    var orden = CATS_SW.map(function (c) { return c.id; });
    lista.sort(function (a, b) { return (orden.indexOf(a.categoria) + 1 || 99) - (orden.indexOf(b.categoria) + 1 || 99); });
    B.software = lista;
  }

  function card(r) {
    if (r.profe) {
      return '<article class="card card-profe">' +
        '<div class="meta"><span class="tag t">' + esc(r.estructura || TIPOS[r.tipo] || 'Recurso') + '</span><span class="tag">De profesores</span>' +
          (r.partes ? '<span class="tag">' + r.partes + ' ' + esc(r.partesNombre) + '</span>' : '') + '</div>' +
        '<h3>' + esc(r.titulo) + '</h3><p>' + esc(r.resumen) + '</p>' +
        '<div class="logos">' + logos(r) + '</div>' +
        '<div class="by">' + esc(r.autor) + (r.actualizado ? ' · ' + esc(fecha(r.actualizado)) : '') + (r.partes && r.hechas ? ' · ' + r.hechas + ' de ' + r.partes + ' completados' : '') + '</div>' +
        '<div class="go-row"><button class="go" type="button" data-profe="' + esc(r.profe) + '">' + (r.partes ? (r.hechas && r.hechas < r.partes ? 'Continuar' : 'Abrir guía') : 'Ver recurso') + '</button></div>' +
        '</article>';
    }
    var url = safeUrl(r.url), repo = /^https?:/i.test(url) ? safeUrl(r.repo) : '';   // las guías integradas en Comunidad no enlazan a su repositorio
    var secs = (r.secciones || []).length && url ? '<details class="sec"><summary>Ir a una sección (' + r.secciones.length + ')</summary><ol>' +
      r.secciones.map(function (s) { return '<li><a href="' + esc(url + '#' + encodeURIComponent(s.ancla)) + '"' + destino(url) + '>' + esc(s.titulo) + '</a></li>'; }).join('') + '</ol></details>' : '';
    var abrir = r.tipo === 'video' && /\.mp4$/i.test(url)
      ? '<button class="go" type="button" data-video="' + esc(url) + '" data-title="' + esc(r.titulo) + '">Ver video</button>'
      : (url ? '<a class="go" href="' + esc(url) + '"' + destino(url) + '>Abrir ' + esc((TIPOS[r.tipo] || 'recurso').toLowerCase()) + '</a>' : '');
    return '<article class="card">' +
      '<div class="meta"><span class="tag t">' + esc(TIPOS[r.tipo] || r.tipo) + '</span><span class="tag">' + esc(NIVEL[r.nivel] || r.nivel || '') + '</span>' + (r.duracion ? '<span class="tag">' + esc(r.duracion) + '</span>' : '') + '</div>' +
      '<h3>' + esc(r.titulo) + '</h3><p>' + esc(r.resumen) + '</p>' +
      '<div class="logos">' + logos(r) + '</div>' +
      '<div class="by">' + esc(r.autor || 'LAED') + (r.actualizado ? ' · ' + esc(fecha(r.actualizado)) : '') + '</div>' +
      secs +
      '<div class="go-row">' + abrir + (repo ? '<a class="go ghost" href="' + esc(repo) + '" target="_blank" rel="noopener">Repositorio</a>' : '') + '</div>' +
      '</article>';
  }

  function render() {
    var cats = S.eje === 'd' ? B.disciplinas : B.software;
    $('ax-d').setAttribute('aria-pressed', S.eje === 'd');
    $('ax-s').setAttribute('aria-pressed', S.eje === 's');
    var lista = '<li><button type="button" data-c="todo" aria-current="' + (S.cat === 'todo') + '"><span class="nm">Toda la biblioteca</span><em>' + todos().length + '</em></button></li>' +
      cats.map(function (c) {
        return '<li><button type="button" data-c="' + esc(c.id) + '" aria-current="' + (S.cat === c.id) + '"><span class="nm">' + icono(c) + esc(c.nombre) + '</span><em>' + cuenta(S.eje, c.id) + '</em></button></li>';
      }).join('');
    $('cats').innerHTML = lista;
    // Selector visual (tablet y móvil): reemplaza la barra deslizable
    var actual = S.cat === 'todo' ? null : (S.eje === 'd' ? dis(S.cat) : sw(S.cat));
    $('pick-lbl').textContent = S.eje === 'd' ? 'Disciplina' : 'Software';
    $('pick-val').innerHTML = (actual ? icono(actual) : '') + '<span>' + esc(actual ? actual.nombre : 'Toda la biblioteca') + '</span>';
    $('pick-n').textContent = actual ? cuenta(S.eje, actual.id) : todos().length;
    $('pick-panel').innerHTML = '<button type="button" class="pick-opt" data-c="todo" aria-pressed="' + (S.cat === 'todo') + '"><span class="nm">Toda la biblioteca</span><em>' + todos().length + '</em></button>' +
      cats.map(function (c) {
        return '<button type="button" class="pick-opt" data-c="' + esc(c.id) + '" aria-pressed="' + (S.cat === c.id) + '"><span class="nm">' + icono(c) + esc(c.nombre) + '</span><em>' + cuenta(S.eje, c.id) + '</em></button>';
      }).join('');
    $('types').innerHTML = [['', 'Todos']].concat(Object.keys(TIPOS).map(function (k) { return [k, TIPOS[k]]; })).map(function (t) {
      return '<button type="button" data-t="' + t[0] + '" aria-pressed="' + (S.tipo === t[0]) + '">' + esc(t[1]) + '</button>';
    }).join('');

    var cur = S.cat === 'todo' ? null : (S.eje === 'd' ? dis(S.cat) : sw(S.cat));
    $('head').innerHTML = (cur && S.eje === 's' ? LAEDSoftware.icono(cur) : '') + '<h2>' + esc(cur ? cur.nombre : 'Toda la biblioteca') + '</h2>' + (cur && S.eje === 's' && catNombre(cur.categoria) ? '<span class="tag">' + esc(catNombre(cur.categoria)) + '</span>' : '');
    $('desc').textContent = cur ? (cur.descripcion || 'Guías, tutoriales y videos de ' + cur.nombre + '.') : 'Todos los recursos, del más reciente al más antiguo.';
    $('doc').innerHTML = cur && S.eje === 's' ? panelDocs(cur, true) : '';

    var r = filtrar();
    $('res').innerHTML = r.length ? r.map(card).join('') :
      '<div class="empty"><b>Aún no hay recursos aquí' + (S.q ? ' con esa búsqueda' : '') + '.</b><p>Los profesores de LAED irán agregando guías breves, tutoriales y videos cortos. ' + (cur && S.eje === 's' && panelDocs(cur) ? 'Mientras tanto, consulta la documentación oficial.' : '') + '</p><p><a href="#profesores">¿Eres profesor? Agrega un recurso →</a></p></div>';
    try { history.replaceState(null, '', '#' + (S.cat === 'todo' ? 'biblioteca' : S.cat)); } catch (e) {}
  }

  function feat() {
    $('feat').innerHTML = B.recursos.filter(function (r) { return r.destacado; }).map(function (r) {
      var url = safeUrl(r.url), repo = /^https?:/i.test(url) ? safeUrl(r.repo) : '';   // las guías integradas en Comunidad no enlazan a su repositorio
      return '<article class="feat-card"><span class="tag t" style="align-self:flex-start">' + esc(TIPOS[r.tipo]) + '</span><h3>' + esc(r.titulo) + '</h3><p>' + esc(r.resumen) + '</p><div class="logos">' + logos(r) + '</div><div class="go-row">' +
        (url ? '<a class="go" href="' + esc(url) + '"' + destino(url) + '>Abrir ' + esc((TIPOS[r.tipo] || 'guía').toLowerCase()) + '</a>' : '') + (repo ? '<a class="go ghost" href="' + esc(repo) + '" target="_blank" rel="noopener">Repositorio</a>' : '') + '</div></article>';
    }).join('');
    var grupos = CATS_SW.map(function (c) { return { c: c, s: B.software.filter(function (x) { return x.categoria === c.id; }) }; })
      .concat([{ c: { es: 'Otros' }, s: B.software.filter(function (x) { return !CATS_SW.some(function (c) { return c.id === x.categoria; }); }) }])
      .filter(function (g) { return g.s.length; });
    $('swgrid').innerHTML = grupos.map(function (g) {
      return '<section class="sw-cat"><h3>' + esc(g.c.es) + '</h3><div class="sw-row">' + g.s.map(function (s) {
        var n = cuenta('s', s.id);
        return '<button type="button" data-sw="' + esc(s.id) + '">' + LAEDSoftware.icono(s) + '<span>' + esc(s.nombre) + '</span><em>' + n + ' recurso' + (n === 1 ? '' : 's') + '</em></button>';
      }).join('') + '</div></section>';
    }).join('');
  }

  function bind() {
    $('ax-d').addEventListener('click', function () { S.eje = 'd'; S.cat = 'todo'; render(); });
    $('ax-s').addEventListener('click', function () { S.eje = 's'; S.cat = 'todo'; render(); });
    $('cats').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b) { S.cat = b.getAttribute('data-c'); render(); } });
    var pick = $('pick'), pbtn = $('pick-btn');
    function abrirPick(o) { pick.classList.toggle('open', o); pbtn.setAttribute('aria-expanded', o ? 'true' : 'false'); }
    pbtn.addEventListener('click', function () { abrirPick(!pick.classList.contains('open')); });
    $('pick-panel').addEventListener('click', function (e) {
      var b = e.target.closest('[data-c]'); if (!b) return;
      S.cat = b.getAttribute('data-c'); abrirPick(false); render(); pbtn.focus();
    });
    document.addEventListener('click', function (e) { if (!pick.contains(e.target)) abrirPick(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pick.classList.contains('open')) { abrirPick(false); pbtn.focus(); } });
    $('types').addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (b) { S.tipo = b.getAttribute('data-t'); render(); } });
    $('q').addEventListener('input', function () { S.q = this.value; render(); });
    $('swgrid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-sw]'); if (!b) return;
      S.eje = 's'; S.cat = b.getAttribute('data-sw'); render();
      $('biblioteca').scrollIntoView({ behavior: 'smooth' });
    });
    if ($('nuevos-grid')) $('nuevos-grid').addEventListener('click', function (e) {
      var pr = e.target.closest('[data-profe]');
      if (pr && window.LAEDRecursosProfes) LAEDRecursosProfes.abrir(pr.getAttribute('data-profe'));
    });
    $('res').addEventListener('click', function (e) {
      var pr = e.target.closest('[data-profe]');
      if (pr) { if (window.LAEDRecursosProfes) LAEDRecursosProfes.abrir(pr.getAttribute('data-profe')); return; }
      var b = e.target.closest('[data-video]'); if (!b) return;
      $('vm-t').textContent = b.getAttribute('data-title');
      $('vm-v').src = b.getAttribute('data-video');
      $('vm').classList.add('on'); $('vm-x').focus();
    });
    function cerrar() { $('vm').classList.remove('on'); $('vm-v').pause(); $('vm-v').removeAttribute('src'); }
    $('vm-x').addEventListener('click', cerrar);
    $('vm').addEventListener('click', function (e) { if (e.target === this) cerrar(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
    $('out').addEventListener('click', function () { LAEDAuth.signOut(); location.reload(); });
  }

  function start(s) {
    $('who').textContent = s.correo + ' · ' + LAEDAuth.perfiles[s.perfil];
    if (window.LAEDAcademias) LAEDAcademias.iniciar(s);
    if (window.LAEDRecursosProfes) LAEDRecursosProfes.iniciar(s);
    // En Firebase la biblioteca es el catálogo «biblioteca» (solo con sesión); en demostración, el archivo local.
    LAEDAuth.catalogo('biblioteca', './biblioteca.json').then(function (data) {
      B = data;
      if (window.LAEDRecursosProfes) PROF = LAEDRecursosProfes.publicados().map(deProfesores);
      return LAEDSoftware.cargar().then(function (cat) { unirSoftware(cat); }, function () { CATS_SW = []; });
    }).then(function () {
      if ($('docsdir')) directorioDocs();
      var h = (location.hash || '').slice(1);
      if (B.disciplinas.some(function (d) { return d.id === h; })) { S.eje = 'd'; S.cat = h; }
      else if (B.software.some(function (x) { return x.id === h; })) { S.eje = 's'; S.cat = h; }
      bind(); nuevos(); feat(); render();
      if (h && h !== 'biblioteca' && S.cat !== 'todo') setTimeout(function () { $('biblioteca').scrollIntoView(); }, 50);
    }).catch(function () {
      $('res').innerHTML = '<div class="empty"><b>No se pudo cargar la biblioteca.</b><p>Revisa tu conexión y vuelve a intentarlo.</p></div>';
    });
  }

  LAEDAuth.guard({
    titulo: 'Guías y herramientas <span>de soporte</span>',
    texto: 'Ingresa con tu cuenta de Comunidad LAED para consultar la biblioteca de guías.',
    textoEn: 'Sign in with your LAED Community account to browse the guides library.',
    onReady: start
  });
})();
