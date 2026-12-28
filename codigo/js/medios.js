/* LAED · Fotos de secciones (destacados del plan, visitas y eventos).
   Cada espacio del HTML indica su archivo en data-src, p. ej. ./img/eventos/pixelatl-04.jpg.
   La foto aparece sola cuando existe un archivo con ese nombre (también .jpeg, .png, .webp o .JPG);
   mientras no exista, queda el aviso «Fotografía por publicar». Guía: img/eventos/LEEME.md */
(function () {
  var EXT = ['jpg', 'jpeg', 'png', 'webp', 'JPG'];
  window.LAEDCargaImg = function (f) {
    var src = f.getAttribute('data-src'); if (!src || f.dataset.pedida) return; f.dataset.pedida = '1';
    // primero la extensión escrita en data-src y después las demás: así una foto con el nombre exacto no genera 404
    var base = src.replace(/\.[a-zA-Z]+$/, ''), propia = (src.match(/\.([a-zA-Z]+)$/) || [])[1], i = 0;
    var exts = propia ? [propia].concat(EXT.filter(function (e) { return e !== propia; })) : EXT;
    var et = f.querySelector('.mc-ph b, .hl-cap b');
    (function probar() {
      if (i >= exts.length) return;
      var img = new Image(); img.decoding = 'async';   // sin loading="lazy": fuera de la página no se descargaría
      img.alt = et ? et.textContent.trim() : '';
      img.onload = function () { f.insertBefore(img, f.firstChild); f.classList.add('con-img'); };
      img.onerror = probar;
      img.src = base + '.' + exts[i++];
    })();
  };
  [].forEach.call(document.querySelectorAll('.hl-fig[data-src]'), window.LAEDCargaImg);
})();

/* Toque en pantallas táctiles: imágenes destacadas y laureles de festivales (tocar activa, volver a tocar regresa) */
(function () {
  var tactil = window.matchMedia && matchMedia('(hover: none)').matches;
  function alternar(sel, el) {
    var on = !el.classList.contains('activo');
    [].forEach.call(document.querySelectorAll(sel + '.activo'), function (o) { o.classList.remove('activo'); });
    if (on) el.classList.add('activo');
  }
  document.addEventListener('click', function (e) {
    var f = e.target.closest('.hl-fig');
    if (f) { if (tactil) alternar('.hl-fig', f); return; }
    var l = e.target.closest('#festivales-grid .fest-card');
    if (l) { if (tactil) alternar('#festivales-grid .fest-card', l); return; }
    [].forEach.call(document.querySelectorAll('.hl-fig.activo, #festivales-grid .fest-card.activo'), function (o) { o.classList.remove('activo'); });
  });
  document.addEventListener('keydown', function (e) {
    var f = e.target.closest && e.target.closest('.hl-fig');
    if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); alternar('.hl-fig', f); }
  });
})();
