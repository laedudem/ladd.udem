/* LAED · Proyectos destacados
   Los datos viven en img/proyectos-destacados/proyectos.json (ver LEEME.md de esa carpeta); este archivo solo los dibuja:
   - pestañas por categoría (Cortometrajes 2D, Cortometrajes 3D, Videojuegos), con flechas, Inicio y Fin del teclado
   - tarjeta principal grande (con sinopsis) y cuadrícula del resto; espacios «Proyecto por publicar» mientras una categoría está vacía
   - vista ampliada con portada, video, ficha, anterior/siguiente y regreso del foco
   - si el proyecto también es de evaluación final, enlaza a su ficha en lugar de repetirla */
(function () {
  var sec = document.getElementById('destacados'); if (!sec || !window.fetch) return;
  var tabs = document.getElementById('pd-tabs'), panel = document.getElementById('pd-panel'), grid = document.getElementById('pd-grid');
  var modal = document.getElementById('pd-modal');
  var DIR = './img/proyectos-destacados/';
  var cats = [], proyectos = [], actual = 'cat', lista = [], idx = -1, origen = null, salto = null;

  function en() { return document.documentElement.lang === 'en'; }
  function T(es, ing) { return en() ? ing : es; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function url(u) { return /^(https?:\/\/|\.\/)/.test(u || '') ? u : ''; }
  function img(p) { var f = String(p.portada || ''); return /^[\w .()-]+\.(jpe?g|png|webp|avif|gif)$/i.test(f) ? DIR + encodeURIComponent(f) : ''; }
  function titulo(p) { return (en() && p.titulo_en) || p.titulo || ''; }
  function catNombre(c) { return c ? (en() ? c.en || c.es : c.es) : ''; }
  function catDe(clave) { for (var i = 0; i < cats.length; i++) if (cats[i].clave === clave) return cats[i]; return null; }
  function videoSrc(u) {
    var m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
    if (m) return { iframe: 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0' };
    m = String(u || '').match(/vimeo\.com\/(?:video\/)?(\d+)/); if (m) return { iframe: 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1' };
    if (/\.(mp4|webm)$/i.test(u || '') && url(u)) return { mp4: u };
    return null;
  }
  function deCategoria(clave) {
    var l = proyectos.filter(function (p) { return p.categoria === clave; });
    var k = -1; for (var i = 0; i < l.length; i++) if (l[i].principal === true) { k = i; break; }
    if (k > 0) l.unshift(l.splice(k, 1)[0]);
    return l;
  }

  /* ── Pestañas ── */
  function pintarTabs() {
    tabs.innerHTML = cats.map(function (c) {
      var n = deCategoria(c.clave).length, on = c.clave === actual;
      return '<button type="button" class="pd-tab gal-filter' + (on ? ' active' : '') + '" role="tab" id="pd-tab-' + esc(c.clave) + '" aria-controls="pd-panel" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-cat="' + esc(c.clave) + '">' +
        esc(catNombre(c)) + (n ? ' <span class="pd-n">' + n + '</span>' : '') + '</button>';
    }).join('');
    panel.setAttribute('aria-labelledby', 'pd-tab-' + actual);
  }
  function elegir(clave, enfocar) {
    if (clave === actual) return;
    actual = clave; pintarTabs(); pintar();
    if (enfocar) { var b = document.getElementById('pd-tab-' + clave); if (b) b.focus(); }
  }
  tabs.addEventListener('click', function (e) { var b = e.target.closest('.pd-tab'); if (b) elegir(b.getAttribute('data-cat')); });
  tabs.addEventListener('keydown', function (e) {
    var ks = cats.map(function (c) { return c.clave; }), i = ks.indexOf(actual), n = null;
    if (e.key === 'ArrowRight') n = ks[(i + 1) % ks.length];
    else if (e.key === 'ArrowLeft') n = ks[(i - 1 + ks.length) % ks.length];
    else if (e.key === 'Home') n = ks[0];
    else if (e.key === 'End') n = ks[ks.length - 1];
    if (n !== null) { e.preventDefault(); elegir(n, true); }
  });

  /* ── Tarjetas ── */
  function tarjeta(p, k) {
    var src = img(p), tit = titulo(p), meta = [p.anio].filter(Boolean).join(' · '), sin = (en() && p.sinopsis_en) || p.sinopsis || '';
    return '<li class="pd-item' + (k === 0 ? ' pd-principal' : '') + '"><button type="button" class="pd-card" data-i="' + k + '" aria-label="' + esc(T('Ver ', 'View ') + tit + (p.equipo ? ' · ' + p.equipo : '')) + '">' +
      '<span class="pd-media">' + (src ? '<img src="' + src + '" alt="" loading="lazy" decoding="async">' : '<span class="pd-sin" aria-hidden="true">' + esc(tit) + '</span>') +
      (videoSrc(p.video) ? '<span class="gal-badge" aria-hidden="true">' + T('Video', 'Video') + '</span>' : '') + '</span>' +
      '<span class="pd-info etq">' + (meta ? '<span class="etq-tag">' + esc(meta) + '</span>' : '') +
      '<span class="etq-nombre">' + esc(tit) + '</span>' + (p.equipo ? '<span class="etq-meta">' + esc(p.equipo) + '</span>' : '') +
      (k === 0 && sin ? '<span class="pd-sinopsis">' + esc(sin) + '</span>' : '') + '</span>' +
      '</button></li>';
  }
  function espacio(k) {
    return '<li class="pd-item pd-ph"><div class="pd-card pd-card-ph"><span class="pd-media"><span class="pd-ph-txt">' +
      T('Proyecto por publicar', 'Project coming soon') + '</span></span></div></li>';
  }
  function pintar() {
    lista = deCategoria(actual);
    if (lista.length) grid.innerHTML = lista.map(tarjeta).join('');
    else { var c = catDe(actual), n = Math.max(1, Math.min(12, +(c && c.espacios) || 3)), h = ''; for (var i = 0; i < n; i++) h += espacio(i); grid.innerHTML = h; }
  }
  grid.addEventListener('click', function (e) { var b = e.target.closest('.pd-card[data-i]'); if (b) abrir(+b.getAttribute('data-i'), b); });

  /* ── Vista ampliada ── */
  var mImg = document.getElementById('pd-modal-img'), mMedia = modal.querySelector('.gal-modal-media');
  var mTag = document.getElementById('pd-modal-tag'), mTit = document.getElementById('pd-modal-name');
  var mAut = document.getElementById('pd-modal-autor'), mDesc = document.getElementById('pd-modal-desc');
  var mFicha = document.getElementById('pd-modal-ficha'), mAcc = document.getElementById('pd-modal-acciones');
  var mCont = document.getElementById('pd-modal-count');
  var mPrev = modal.querySelector('.gal-modal-prev'), mNext = modal.querySelector('.gal-modal-next'), mCerrar = modal.querySelector('.gal-modal-close');

  function quitarVideo() { var v = mMedia.querySelector('iframe,video'); if (v) v.remove(); mImg.hidden = !mImg.getAttribute('src'); }
  function mostrar(k) {
    idx = (k + lista.length) % lista.length;
    var p = lista[idx], src = img(p), tit = titulo(p);
    if (src) mImg.setAttribute('src', src); else mImg.removeAttribute('src');
    mImg.alt = tit; quitarVideo();
    mTag.textContent = [catNombre(catDe(p.categoria)), p.anio].filter(Boolean).join(' · ');
    mTit.textContent = tit;
    mAut.textContent = p.equipo || ''; mAut.hidden = !p.equipo;
    var d = (en() && p.sinopsis_en) || p.sinopsis || ''; mDesc.textContent = d; mDesc.hidden = !d;
    var f = '';
    if (p.software) f += '<div><dt>Software</dt><dd>' + esc(p.software) + '</dd></div>';
    var sel = Array.isArray(p.selecciones) ? p.selecciones.filter(Boolean) : [];
    if (sel.length) f += '<div><dt>' + T('Selecciones y premios', 'Selections & awards') + '</dt><dd><ul>' + sel.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></dd></div>';
    mFicha.innerHTML = f; mFicha.hidden = !f;
    var acc = '';
    if (videoSrc(p.video)) acc += '<button type="button" class="gal-accion pd-accion-video">' + T('Reproducir video', 'Play video') + ' <span aria-hidden="true">▶</span></button>';
    if (p.evaluacion) acc += '<button type="button" class="gal-accion pd-accion-eval">' + T('Ver proyecto de evaluación final', 'View capstone project') + ' <span aria-hidden="true">→</span></button>';
    if (url(p.enlace)) acc += '<a class="gal-accion" href="' + esc(p.enlace) + '" target="_blank" rel="noopener noreferrer">' + T('Conoce más', 'Learn more') + ' <span aria-hidden="true">↗</span></a>';
    mAcc.innerHTML = acc; mAcc.hidden = !acc;
    mCont.textContent = (idx + 1) + ' / ' + lista.length;
    var una = lista.length < 2; mPrev.hidden = una; mNext.hidden = una;
  }
  function abrir(k, btn) {
    origen = btn || null; mostrar(k);
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
    document.documentElement.classList.add('gal-abierta'); mCerrar.focus();
  }
  function cerrar() { quitarVideo(); if (modal.open && typeof modal.close === 'function') modal.close(); else modal.removeAttribute('open'); }
  modal.addEventListener('close', function () {
    quitarVideo(); document.documentElement.classList.remove('gal-abierta');
    if (salto !== null) { var t = salto; salto = null; if (window.LAEDTesis) window.LAEDTesis.mostrar(t); return; }
    var b = grid.querySelector('.pd-card[data-i="' + idx + '"]') || origen; if (b) b.focus({ preventScroll: false });
  });
  mCerrar.addEventListener('click', cerrar);
  mPrev.addEventListener('click', function () { mostrar(idx - 1); });
  mNext.addEventListener('click', function () { mostrar(idx + 1); });
  modal.addEventListener('click', function (e) { if (e.target === modal) cerrar(); });
  modal.addEventListener('keydown', function (e) {
    if (e.target.closest('iframe,video')) return;
    if (e.key === 'ArrowLeft' && !mPrev.hidden) { e.preventDefault(); mostrar(idx - 1); }
    if (e.key === 'ArrowRight' && !mNext.hidden) { e.preventDefault(); mostrar(idx + 1); }
  });
  mAcc.addEventListener('click', function (e) {
    var p = lista[idx];
    if (e.target.closest('.pd-accion-video')) {
      var v = videoSrc(p.video), el;
      if (v.iframe) { el = document.createElement('iframe'); el.src = v.iframe; el.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; el.allowFullscreen = true; el.title = titulo(p); }
      else { el = document.createElement('video'); el.src = v.mp4; el.controls = true; el.autoplay = true; el.playsInline = true; }
      quitarVideo(); mImg.hidden = true; mMedia.appendChild(el);
    }
    if (e.target.closest('.pd-accion-eval')) { salto = p.evaluacion; cerrar(); }
  });

  new MutationObserver(function () { if (cats.length) { pintarTabs(); pintar(); if (modal.open) mostrar(idx); } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  fetch(DIR + 'proyectos.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !Array.isArray(d.categorias) || !d.categorias.length) return;
    cats = d.categorias.filter(function (c) { return c && c.clave; });
    proyectos = (Array.isArray(d.proyectos) ? d.proyectos : []).filter(function (p) { return p && p.titulo && catDe(p.categoria); });
    actual = cats[0].clave; pintarTabs(); pintar();
  }).catch(function () {});
})();
