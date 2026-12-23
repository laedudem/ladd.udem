/* LAED · Proyectos de tesis: carrusel con flechas, puntos, deslizamiento y teclado.
   Los proyectos se leen de tesis/proyectos.json; si la lista está vacía se muestran los espacios del HTML. */
(function () {
  var tc = document.getElementById('tc'); if (!tc) return;
  var track = document.getElementById('tc-track'), dots = document.getElementById('tc-dots'), count = document.getElementById('tc-count');
  var prev = tc.querySelector('.tc-prev'), next = tc.querySelector('.tc-next');
  var i = 0, slides = [];
  function en() { return document.documentElement.lang === 'en'; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function url(u) { return /^(https?:|\.\/|\/)/.test(u || '') ? u : ''; }
  function slide(p, n, tot) {
    var v = p.video || {}, yt = /^[\w-]{6,20}$/.test(v.youtube || '') ? v.youtube : '', mp4 = url(v.mp4), img = url(p.imagen), bd = url(p.breakdown);
    var sw = Array.isArray(p.software) ? p.software.join(', ') : (p.software || '');
    var L = en() ? ['Author', 'Description', 'Discipline', 'Software', 'Year', 'Learn more', 'Play video: ', 'Project details'] : ['Autor', 'Descripción', 'Disciplina', 'Software', 'Año', 'Conoce más', 'Reproducir video: ', 'Detalles del proyecto'];
    var portada = img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<span class="tes-poster" aria-hidden="true"></span>';
    var media = (yt || mp4)
      ? '<button type="button" class="tc-media" data-yt="' + esc(yt) + '" data-mp4="' + esc(mp4) + '" aria-label="' + esc(L[6] + (p.titulo || '')) + '">' + portada + '<span class="tc-play" aria-hidden="true"></span></button>'
      : '<div class="tc-media">' + portada + '</div>';
    var fila = function (k, val) { return val ? '<div><dt>' + k + '</dt><dd>' + esc(val) + '</dd></div>' : ''; };
    return '<article class="tc-slide" role="group" aria-roledescription="' + (en() ? 'slide' : 'diapositiva') + '" aria-label="' + n + ' / ' + tot + '"><div class="tc-card">' + media +
      '<div class="tc-body">' + (p.disciplina ? '<span class="gcp-tag">' + esc(p.disciplina) + '</span>' : '') + '<h3 class="tc-title">' + esc(p.titulo) + '</h3></div>' +
      '<div class="tc-det"><button type="button" class="tc-det-btn" aria-expanded="false" aria-controls="tc-det-' + n + '"><span>' + L[7] + '</span><span class="pl-chev" aria-hidden="true"></span></button>' +
      '<div class="tc-det-panel" id="tc-det-' + n + '" role="region"><div class="tc-det-in"><dl class="tes-ficha">' + fila(L[0], p.autor) + fila(L[1], p.descripcion) + fila(L[2], p.disciplina) + fila(L[3], sw) + fila(L[4], p.anio) + '</dl>' +
      (bd ? '<a class="tes-more" href="' + esc(bd) + '" target="_blank" rel="noopener noreferrer">' + L[5] + ' <span aria-hidden="true">→</span></a>' : '') + '</div></div></div></div></article>';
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
    else if (m.dataset.mp4) { el = document.createElement('video'); el.src = m.dataset.mp4; el.controls = true; el.autoplay = true; el.playsInline = true; }
    if (!el) return;
    var w = document.createElement('div'); w.className = 'tc-media tc-media-vivo'; w.appendChild(el); w._orig = m;
    m.replaceWith(w);
  });
  montar();
  if (!window.fetch) return;
  fetch('./tesis/proyectos.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    var ps = d && Array.isArray(d.proyectos) ? d.proyectos.filter(function (p) { return p && p.titulo; }) : [];
    if (!ps.length) return;
    track.innerHTML = ps.map(function (p, k) { return slide(p, k + 1, ps.length); }).join('');
    montar();
  }).catch(function () {});
})();
