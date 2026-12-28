/* LAED · Galería de trabajos de alumnos
   Los datos viven en img/galeria/galeria.json (ver img/galeria/LEEME.md); este archivo solo los dibuja:
   - cuadrícula de tarjetas con imagen, disciplina, título y autor
   - filtros por categoría (solo aparecen si hay al menos 2 categorías con 2 o más trabajos)
   - paginación numerada: 12 por página en escritorio, 9 en iPad y 8 en móvil
   - vista ampliada con anterior/siguiente, teclado (← → Esc) y regreso del foco
   - si la obra es de un proyecto de evaluación final, enlaza a su ficha en lugar de repetirla
   - orden aleatorio: en cada visita o recarga se genera una semilla nueva (crypto.getRandomValues) y con ella
     se barajan todos los trabajos (Fisher–Yates); ese orden se conserva mientras la página siga abierta */
(function () {
  var sec = document.getElementById('galeria'); if (!sec || !window.fetch) return;
  var grid = document.getElementById('gal-grid'), filtrosEl = document.getElementById('gal-filters');
  var pagEl = document.getElementById('gal-pag'), estado = document.getElementById('gal-estado');
  var modal = document.getElementById('gal-modal');
  var DIR = './img/galeria/';
  var datos = null, cats = {}, filtro = 'all', pagina = 1, lista = [], actual = -1, origen = null, saltoTesis = null;

  function en() { return document.documentElement.lang === 'en'; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function url(u) { return /^(https?:\/\/|\.\/)/.test(u || '') ? u : ''; }
  function img(t) { var f = String(t.imagen || ''); return /^[\w .()-]+\.(jpe?g|png|webp|gif|avif)$/i.test(f) ? DIR + encodeURIComponent(f) : ''; }
  function T(es, ing) { return en() ? ing : es; }
  function catNombre(k) { var c = cats[k]; return c ? (en() ? c.en || c.es : c.es) : ''; }
  function titulo(t) { return (en() && t.titulo_en) || t.titulo || ''; }
  function disc(t) { return (en() && t.disciplina_en) || t.disciplina || catNombre(t.categoria); }
  // Semilla de esta carga de página y generador determinista (mulberry32) a partir de ella
  function nuevaSemilla() {
    if (window.crypto && crypto.getRandomValues) { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; }
    return Math.floor(Math.random() * 4294967296) >>> 0;
  }
  function generador(semilla) {
    var s = semilla >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0; var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Fisher–Yates sobre una copia: cada trabajo aparece exactamente una vez y sus datos no se tocan
  function barajar(arr, semilla) {
    var r = generador(semilla), a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  var SEMILLA = nuevaSemilla();
  function porPagina() { var w = window.innerWidth; return w < 600 ? 8 : w < 1024 ? 9 : 12; }
  function nombre(t) { return titulo(t) || t.autor || T('Trabajo de alumno', 'Student work'); }

  /* ── Filtros ── */
  function pintarFiltros() {
    var n = {}; datos.forEach(function (t) { n[t.categoria] = (n[t.categoria] || 0) + 1; });
    var usables = Object.keys(cats).filter(function (k) { return n[k] >= 2; });
    if (usables.length < 2) { filtrosEl.hidden = true; filtro = 'all'; return; }
    filtrosEl.hidden = false;
    var b = function (k, txt) { return '<button type="button" class="gal-filter' + (filtro === k ? ' active' : '') + '" data-filter="' + esc(k) + '" aria-pressed="' + (filtro === k) + '">' + esc(txt) + '</button>'; };
    filtrosEl.innerHTML = b('all', T('Todos', 'All')) + usables.map(function (k) { return b(k, catNombre(k)); }).join('');
  }

  /* ── Tarjetas ── */
  function tarjeta(t, k) {
    var src = img(t), tit = titulo(t), aut = t.autor || '', dc = disc(t);
    // Barra con disciplina, título y autor: solo si hay algún dato (los trabajos nuevos se completan en galeria.json)
    var info = (dc || tit || aut) ? '<span class="gal-info etq">' + (dc ? '<span class="gal-tech etq-tag">' + esc(dc) + '</span>' : '') +
      ((tit || aut) ? '<span class="gal-name etq-nombre">' + esc(tit || aut) + '</span>' : '') +
      (tit && aut ? '<span class="gal-autor etq-meta">' + esc(aut) + '</span>' : '') + '</span>' : '';
    return '<li class="gal-item"><button type="button" class="gal-card" data-i="' + k + '" aria-label="' + esc(T('Ver ', 'View ') + nombre(t) + (tit && aut ? ' · ' + aut : '')) + '">' +
      '<span class="gal-media">' + (src ? '<img src="' + src + '" alt="" loading="lazy" decoding="async">' : '') +
      (t.video ? '<span class="gal-badge" aria-hidden="true">' + T('Video', 'Video') + '</span>' : '') + '</span>' +
      info + '</button></li>';
  }
  function pintar(enfocar) {
    lista = datos.filter(function (t) { return filtro === 'all' || t.categoria === filtro; });
    var pp = porPagina(), total = Math.max(1, Math.ceil(lista.length / pp));
    pagina = Math.min(Math.max(1, pagina), total);
    var desde = (pagina - 1) * pp, vis = lista.slice(desde, desde + pp);
    grid.innerHTML = vis.map(function (t, k) { return tarjeta(t, desde + k); }).join('');
    estado.textContent = lista.length
      ? T('Mostrando ', 'Showing ') + (desde + 1) + '–' + (desde + vis.length) + T(' de ', ' of ') + lista.length
      : T('No hay trabajos en esta categoría.', 'No work in this category yet.');
    pintarPag(total);
    if (enfocar) { var p = grid.querySelector('.gal-card'); if (p) p.focus({ preventScroll: true }); }
  }
  function pintarPag(total) {
    if (total < 2) { pagEl.hidden = true; pagEl.innerHTML = ''; return; }
    pagEl.hidden = false;
    var h = '<button type="button" class="gal-pag-btn gal-pag-flecha" data-p="' + (pagina - 1) + '"' + (pagina === 1 ? ' disabled' : '') + ' aria-label="' + T('Página anterior', 'Previous page') + '"><span aria-hidden="true">←</span></button>';
    for (var p = 1; p <= total; p++) h += '<button type="button" class="gal-pag-btn" data-p="' + p + '"' + (p === pagina ? ' aria-current="page"' : '') + ' aria-label="' + T('Página ', 'Page ') + p + '">' + p + '</button>';
    h += '<button type="button" class="gal-pag-btn gal-pag-flecha" data-p="' + (pagina + 1) + '"' + (pagina === total ? ' disabled' : '') + ' aria-label="' + T('Página siguiente', 'Next page') + '"><span aria-hidden="true">→</span></button>';
    pagEl.innerHTML = h;
  }

  /* ── Vista ampliada ── */
  var mImg = document.getElementById('gal-modal-img'), mMedia = modal.querySelector('.gal-modal-media');
  var mTag = document.getElementById('gal-modal-tech'), mTit = document.getElementById('gal-modal-name');
  var mAut = document.getElementById('gal-modal-autor'), mDesc = document.getElementById('gal-modal-desc');
  var mAcc = document.getElementById('gal-modal-acciones'), mCont = document.getElementById('gal-modal-count');
  var mPrev = modal.querySelector('.gal-modal-prev'), mNext = modal.querySelector('.gal-modal-next'), mCerrar = modal.querySelector('.gal-modal-close');

  function videoSrc(u) {
    var m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
    if (m) return { iframe: 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0' };
    m = String(u || '').match(/vimeo\.com\/(?:video\/)?(\d+)/); if (m) return { iframe: 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1' };
    if (/\.(mp4|webm)$/i.test(u || '') && url(u)) return { mp4: u };
    return null;
  }
  function quitarVideo() { var v = mMedia.querySelector('iframe,video'); if (v) v.remove(); mImg.hidden = false; }
  function mostrar(k) {
    actual = (k + lista.length) % lista.length;
    var t = lista[actual], src = img(t), tit = titulo(t), aut = t.autor || '';
    quitarVideo();
    mImg.src = src; mImg.alt = nombre(t) + (tit && aut ? ' · ' + aut : '');
    mTag.textContent = [disc(t), t.anio].filter(Boolean).join(' · '); mTag.hidden = !mTag.textContent;
    mTit.textContent = tit || aut; mTit.hidden = !mTit.textContent;
    // Sin título, el diálogo se nombra con el texto genérico para lectores de pantalla
    if (mTit.hidden) { modal.removeAttribute('aria-labelledby'); modal.setAttribute('aria-label', nombre(t)); }
    else { modal.removeAttribute('aria-label'); modal.setAttribute('aria-labelledby', 'gal-modal-name'); }
    mAut.textContent = tit && aut ? aut : ''; mAut.hidden = !(tit && aut);
    var d = (en() && t.descripcion_en) || t.descripcion || ''; mDesc.textContent = d; mDesc.hidden = !d;
    var acc = '';
    if (videoSrc(t.video)) acc += '<button type="button" class="gal-accion gal-accion-video">' + T('Reproducir video', 'Play video') + ' <span aria-hidden="true">▶</span></button>';
    if (t.tesis) acc += '<button type="button" class="gal-accion gal-accion-tesis">' + T('Ver proyecto de evaluación final', 'View capstone project') + ' <span aria-hidden="true">→</span></button>';
    if (url(t.enlace)) acc += '<a class="gal-accion" href="' + esc(t.enlace) + '" target="_blank" rel="noopener noreferrer">' + T('Conoce más', 'Learn more') + ' <span aria-hidden="true">↗</span></a>';
    mAcc.innerHTML = acc; mAcc.hidden = !acc;
    mCont.textContent = (actual + 1) + ' / ' + lista.length;
    var una = lista.length < 2; mPrev.hidden = una; mNext.hidden = una;
  }
  function abrir(k, btn) {
    origen = btn || null; mostrar(k);
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
    document.documentElement.classList.add('gal-abierta');
    mCerrar.focus();
  }
  function cerrar() {
    quitarVideo();
    if (modal.open && typeof modal.close === 'function') modal.close(); else modal.removeAttribute('open');
  }
  modal.addEventListener('close', function () {
    quitarVideo(); document.documentElement.classList.remove('gal-abierta');
    if (saltoTesis !== null) { var tt = saltoTesis; saltoTesis = null; if (window.LAEDTesis) window.LAEDTesis.mostrar(tt); return; }
    // el foco regresa a la tarjeta de la obra que se estaba viendo (cambia de página si hizo falta)
    var pp = porPagina(), pag = Math.floor(actual / pp) + 1;
    if (pag !== pagina) { pagina = pag; pintar(); }
    var b = grid.querySelector('.gal-card[data-i="' + actual + '"]') || origen; if (b) b.focus({ preventScroll: false });
  });
  mCerrar.addEventListener('click', cerrar);
  mPrev.addEventListener('click', function () { mostrar(actual - 1); });
  mNext.addEventListener('click', function () { mostrar(actual + 1); });
  modal.addEventListener('click', function (e) { if (e.target === modal) cerrar(); });
  modal.addEventListener('keydown', function (e) {
    if (e.target.closest('iframe,video')) return;
    if (e.key === 'ArrowLeft' && !mPrev.hidden) { e.preventDefault(); mostrar(actual - 1); }
    if (e.key === 'ArrowRight' && !mNext.hidden) { e.preventDefault(); mostrar(actual + 1); }
  });
  mAcc.addEventListener('click', function (e) {
    var t = lista[actual];
    if (e.target.closest('.gal-accion-video')) {
      var v = videoSrc(t.video), el;
      if (v.iframe) { el = document.createElement('iframe'); el.src = v.iframe; el.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; el.allowFullscreen = true; el.title = nombre(t); }
      else { el = document.createElement('video'); el.src = v.mp4; el.controls = true; el.autoplay = true; el.playsInline = true; }
      mImg.hidden = true; mMedia.appendChild(el);
    }
    if (e.target.closest('.gal-accion-tesis')) {
      saltoTesis = t.tesis; cerrar();   // al cerrarse, la página baja a la ficha y el foco queda en su título
    }
  });

  /* ── Eventos de la sección ── */
  filtrosEl.addEventListener('click', function (e) {
    var b = e.target.closest('.gal-filter'); if (!b) return;
    filtro = b.getAttribute('data-filter'); pagina = 1;
    [].forEach.call(filtrosEl.children, function (x) { var on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-pressed', on); });
    pintar();
  });
  pagEl.addEventListener('click', function (e) {
    var b = e.target.closest('.gal-pag-btn'); if (!b || b.disabled) return;
    pagina = +b.getAttribute('data-p'); pintar(true);
    var top = sec.querySelector('.gal-filters:not([hidden])') || grid;
    if (top.getBoundingClientRect().top < 0) top.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  // Pantallas táctiles: el primer toque muestra la barra con los datos; el segundo abre la vista ampliada.
  // Con mouse o teclado (Enter, Espacio) se abre directo.
  var tactil = window.matchMedia ? matchMedia('(hover: none)') : { matches: false };
  function ocultarBarras(excepto) { [].forEach.call(grid.querySelectorAll('.gal-card.mostrar'), function (x) { if (x !== excepto) x.classList.remove('mostrar'); }); }
  grid.addEventListener('click', function (e) {
    var b = e.target.closest('.gal-card'); if (!b) return;
    if (tactil.matches && e.detail !== 0 && b.querySelector('.gal-info') && !b.classList.contains('mostrar')) {
      ocultarBarras(b); b.classList.add('mostrar'); return;
    }
    ocultarBarras(); abrir(+b.getAttribute('data-i'), b);
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.gal-card')) ocultarBarras(); });

  var pp0 = porPagina(), tr;
  window.addEventListener('resize', function () {
    clearTimeout(tr); tr = setTimeout(function () {
      var pp = porPagina(); if (pp === pp0 || !datos) return;
      var primero = (pagina - 1) * pp0; pp0 = pp; pagina = Math.floor(primero / pp) + 1; pintar();
    }, 120);
  });
  new MutationObserver(function () { if (datos) { pintarFiltros(); pintar(); if (modal.open) mostrar(actual); } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  fetch(DIR + 'galeria.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !Array.isArray(d.trabajos)) return;
    (d.categorias || []).forEach(function (c) { if (c && c.clave) cats[c.clave] = c; });
    datos = barajar(d.trabajos.filter(function (t) { return t && img(t); }), SEMILLA);
    sec.setAttribute('data-semilla', SEMILLA);
    pintarFiltros(); pintar();
  }).catch(function () { estado.textContent = T('No se pudo cargar la galería.', 'The gallery could not be loaded.'); });
})();
