/* LAED · Proyectos de tesis: carrusel con flechas, puntos, deslizamiento y teclado.
   Cada proyecto del HTML acepta tres datos opcionales en su <article class="tc-slide">:
     data-video="…"      enlace de YouTube, Vimeo o Google Drive, o archivo ./videos/tesis/nombre.mp4
     data-portada="…"    imagen de portada, p. ej. ./img/tesis/kisper.jpg (en YouTube se usa su miniatura si se deja vacío)
     data-breakdown="…"  enlace del botón «Conoce más»
   Los proyectos de tesis/proyectos.json se agregan DESPUÉS de los del HTML, con la misma tarjeta.
   Un proyecto del JSON sin «titulo» no se publica: es un espacio preparado para llenarse después. */
(function () {
  var tc = document.getElementById('tc'); if (!tc) return;
  var track = document.getElementById('tc-track'), dots = document.getElementById('tc-dots'), count = document.getElementById('tc-count');
  var prev = tc.querySelector('.tc-prev'), next = tc.querySelector('.tc-next');
  var i = 0, slides = [];
  function en() { return document.documentElement.lang === 'en'; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function url(u) { return /^(https?:|\.\/|\/)/.test(u || '') ? u : ''; }
  /* Proyecto del JSON → mismo marcado que un <article class="tc-slide"> escrito en el HTML */
  function slide(p, n) {
    var v = p.video, vid = typeof v === 'string' ? v : v && (v.youtube || v.vimeo || v.drive || v.mp4) || '';
    var sw = Array.isArray(p.software) ? p.software.join(', ') : (p.software || '');
    var vacio = '<span data-i18n="399">Por publicar</span>';
    var fila = function (k, txt, val) { return '<div><dt data-i18n="' + k + '">' + txt + '</dt><dd>' + (val ? esc(val) : vacio) + '</dd></div>'; };
    var num = n < 10 ? '0' + n : '' + n;
    return '<article class="tc-slide tes-vacio" data-titulo="' + esc(p.titulo) + '" data-video="' + esc(vid) + '" data-portada="' + esc(url(p.portada || p.imagen)) + '" data-breakdown="' + esc(url(p.breakdown)) + '" role="group" aria-roledescription="diapositiva">' +
      '<div class="tc-card"><div class="tc-media"><span class="tes-poster" aria-hidden="true"><span data-i18n="400">Video y portada por publicar</span></span><span class="tc-play" aria-hidden="true"></span></div>' +
      '<div class="tc-body"><span class="gcp-tag">' + (p.tipo ? '<span>' + esc(p.tipo) + '</span> ' : '') + num + '</span><h3 class="tc-title">' + esc(p.titulo) + '</h3></div>' +
      '<div class="tc-det"><button type="button" class="tc-det-btn" aria-expanded="false" aria-controls="tc-det-' + n + '"><span data-i18n="404">Detalles del proyecto</span><span class="pl-chev" aria-hidden="true"></span></button>' +
      '<div class="tc-det-panel" id="tc-det-' + n + '" role="region"><div class="tc-det-in"><dl class="tes-ficha">' +
      fila(393, 'Director', p.director || p.autor) + fila(394, 'Descripción', p.descripcion) + fila(395, 'Disciplina', p.disciplina) + fila(396, 'Software', sw) + fila(397, 'Año', p.anio) +
      '</dl><span class="tes-more" aria-disabled="true"><span data-i18n="392">Conoce más</span> <span aria-hidden="true">→</span></span></div></div></div></div></article>';
  }
  /* Convierte un enlace en {yt|vimeo|drive|mp4} */
  function video(u) {
    u = String(u || '').trim(); if (!u) return null;
    var m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,20})/);
    if (m) return { yt: m[1] };
    if (/^[\w-]{11}$/.test(u)) return { yt: u };
    m = u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([\w]+))?/); if (m) return { vimeo: m[1] + (m[2] ? '?h=' + m[2] : '') };
    m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/); if (m) return { drive: m[1] };
    if (/\.(mp4|webm|mov)(\?.*)?$/i.test(u) && url(u)) return { mp4: u };
    return null;
  }
  /* Proyectos escritos en el HTML: si tienen data-video, la portada se vuelve botón de reproducir */
  function activarHTML() {
    [].forEach.call(track.querySelectorAll('.tc-slide'), function (sl) {
      var v = video(sl.getAttribute('data-video')), media = sl.querySelector('.tc-media');
      var bd = url(sl.getAttribute('data-breakdown') || ''), mas = sl.querySelector('span.tes-more');
      if (bd && mas) {
        var a = document.createElement('a'); a.className = 'tes-more'; a.href = bd; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.innerHTML = mas.innerHTML; mas.replaceWith(a);
      }
      if (!v || !media || media.tagName === 'BUTTON') return;
      var port = url(sl.getAttribute('data-portada') || '') || (v.yt ? 'https://i.ytimg.com/vi/' + v.yt + '/hqdefault.jpg' : '');
      var t = sl.querySelector('.tc-title'), b = document.createElement('button');
      b.type = 'button'; b.className = 'tc-media';
      b.dataset.yt = v.yt || ''; b.dataset.vimeo = v.vimeo || ''; b.dataset.drive = v.drive || ''; b.dataset.mp4 = v.mp4 || '';
      b.setAttribute('aria-label', (en() ? 'Play video: ' : 'Reproducir video: ') + (t ? t.textContent.trim() : ''));
      // Portada: imagen indicada, miniatura de YouTube o, para archivos MP4, el primer cuadro del propio video
      var cara = port ? '<img src="' + esc(port) + '" alt="" loading="lazy">'
        : v.mp4 ? '<video src="' + esc(v.mp4) + '#t=0.5" preload="metadata" muted playsinline tabindex="-1" aria-hidden="true"></video>'
        : media.innerHTML.replace(/<span class="tc-play"[^>]*><\/span>/, '');
      b.innerHTML = cara + '<span class="tc-play" aria-hidden="true"></span>';
      media.replaceWith(b);
      sl.classList.remove('tes-vacio');
    });
  }
  function detener(sl) {   // al salir de un proyecto: cierra detalles y detiene el video
    var b = sl.querySelector('.tc-det-btn'); if (b) { b.setAttribute('aria-expanded', 'false'); sl.classList.remove('det-abierto'); }
    var m = sl.querySelector('.tc-media-vivo'); if (m && m._orig) { m.replaceWith(m._orig); }
  }
  function ir(n, foco) {
    if (!slides.length) return;
    var antes = i;
    i = (n + slides.length) % slides.length;
    if (antes !== i) detener(slides[antes]);
    track.style.transform = 'translateX(' + (-100 * i) + '%)';
    slides.forEach(function (sl, k) { var on = k === i; sl.setAttribute('aria-hidden', on ? 'false' : 'true'); if ('inert' in sl) sl.inert = !on; });
    [].forEach.call(dots.children, function (d, k) { d.setAttribute('aria-current', k === i ? 'true' : 'false'); });
    count.textContent = (i + 1) + ' / ' + slides.length;
    var una = slides.length < 2; prev.hidden = una; next.hidden = una; dots.hidden = una;
    if (foco) { var t = slides[i].querySelector('.tc-title'); if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); } }
  }
  function montar() {
    slides = [].slice.call(track.querySelectorAll('.tc-slide'));
    slides.forEach(function (sl, k) { sl.setAttribute('aria-label', (k + 1) + ' / ' + slides.length); });
    dots.innerHTML = slides.map(function (_, k) {
      return '<button type="button" class="tc-dot" aria-label="' + (en() ? 'Go to project ' : 'Ir al proyecto ') + (k + 1) + '"></button>';
    }).join('');
    i = 0; ir(0);
  }
  prev.addEventListener('click', function () { ir(i - 1); });
  next.addEventListener('click', function () { ir(i + 1); });
  dots.addEventListener('click', function (e) { var d = e.target.closest('.tc-dot'); if (d) ir([].indexOf.call(dots.children, d)); });
  tc.addEventListener('keydown', function (e) {
    if (e.target.closest('input,textarea')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); ir(i - 1, true); }
    if (e.key === 'ArrowRight') { e.preventDefault(); ir(i + 1, true); }
  });
  /* Swipe táctil */
  var x0 = null, y0 = null;
  track.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  track.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) ir(i + (dx < 0 ? 1 : -1));
  });
  /* Detalles del proyecto (desplegable) y reproducción */
  track.addEventListener('click', function (e) {
    var b = e.target.closest('.tc-det-btn');
    if (b) {
      var abre = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', abre ? 'true' : 'false');
      b.closest('.tc-slide').classList.toggle('det-abierto', abre);
      return;
    }
    var m = e.target.closest('button.tc-media'); if (!m) return;
    var el;
    if (m.dataset.yt) { el = document.createElement('iframe'); el.src = 'https://www.youtube-nocookie.com/embed/' + m.dataset.yt + '?autoplay=1&rel=0'; el.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; el.allowFullscreen = true; el.title = m.getAttribute('aria-label'); }
    else if (m.dataset.vimeo) { el = document.createElement('iframe'); el.src = 'https://player.vimeo.com/video/' + m.dataset.vimeo + (m.dataset.vimeo.indexOf('?') < 0 ? '?' : '&') + 'autoplay=1'; el.allow = 'autoplay; fullscreen; picture-in-picture'; el.allowFullscreen = true; el.title = m.getAttribute('aria-label'); }
    else if (m.dataset.drive) { el = document.createElement('iframe'); el.src = 'https://drive.google.com/file/d/' + m.dataset.drive + '/preview'; el.allow = 'autoplay; fullscreen'; el.allowFullscreen = true; el.title = m.getAttribute('aria-label'); }
    else if (m.dataset.mp4) { el = document.createElement('video'); el.src = m.dataset.mp4; el.controls = true; el.autoplay = true; el.playsInline = true; }
    if (!el) return;
    var w = document.createElement('div'); w.className = 'tc-media tc-media-vivo'; w.appendChild(el); w._orig = m;
    m.replaceWith(w);
  });
  activarHTML();
  montar();
  if (!window.fetch) return;
  fetch('./tesis/proyectos.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    // títulos que ya están en el HTML: no se repiten
    var ya = [].map.call(track.querySelectorAll('.tc-title'), function (t) { return t.textContent.trim().toLowerCase(); });
    var ps = d && Array.isArray(d.proyectos) ? d.proyectos.filter(function (p) { var t = String(p && p.titulo || '').trim().toLowerCase(); return t && ya.indexOf(t) < 0; }) : [];
    if (!ps.length) return;
    var base = track.querySelectorAll('.tc-slide').length, tmp = document.createElement('div');
    tmp.innerHTML = ps.map(function (p, k) { return slide(p, base + k + 1); }).join('');
    // si la página ya está en inglés, los textos nuevos también
    if (en() && window.LAED_EN) [].forEach.call(tmp.querySelectorAll('[data-i18n]'), function (el) { el._es = el.innerHTML; var t = window.LAED_EN[el.getAttribute('data-i18n')]; if (t) el.innerHTML = t; });
    while (tmp.firstChild) track.appendChild(tmp.firstChild);
    activarHTML();
    var antes = i; montar(); ir(antes);
  }).catch(function () {});
  /* Para la galería: muestra la ficha de un proyecto por su título */
  window.LAEDTesis = {
    mostrar: function (titulo) {
      var n = String(titulo || '').trim().toLowerCase(), k = -1;
      slides.forEach(function (sl, j) { var t = sl.querySelector('.tc-title'); if (k < 0 && t && t.textContent.trim().toLowerCase() === n) k = j; });
      var secT = document.getElementById('tesis'); if (secT) secT.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      if (k >= 0) ir(k, true);
    }
  };
})();
