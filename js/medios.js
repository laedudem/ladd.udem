/* LAED · Imágenes de secciones (destacados del plan, visitas y eventos).
   Cada espacio del HTML tiene data-espacio="carpeta/nombre". La imagen solo se muestra cuando
   data/medios.json la asigna a ese espacio con "publicar": true. Mientras tanto queda el aviso
   «Fotografía por publicar». Así ninguna foto aparece en una sección que no le corresponde. */
(function () {
  window.LAEDCargaImg = function (f) {
    var src = f.getAttribute('data-src'); if (!src || f.dataset.pedida) return; f.dataset.pedida = '1';
    var img = new Image(); img.alt = f.getAttribute('data-alt') || ''; img.decoding = 'async';
    img.onload = function () { f.insertBefore(img, f.firstChild); f.classList.add('con-img'); };
    img.src = src;
  };
  if (!window.fetch) return;
  fetch('./data/medios.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    var lista = d && Array.isArray(d.imagenes) ? d.imagenes : [];
    lista.forEach(function (m) {
      if (!m || m.publicar !== true || !m.espacio || !/^img\/[\w\/.-]+$/.test(m.archivo || '')) return;
      var f = document.querySelector('[data-espacio="' + m.espacio.replace(/"/g, '') + '"]'); if (!f) return;
      f.setAttribute('data-src', './' + m.archivo);
      if (m.descripcion) f.setAttribute('data-alt', m.descripcion);
    });
    [].forEach.call(document.querySelectorAll('.hl-fig[data-src]'), window.LAEDCargaImg);
    [].forEach.call(document.querySelectorAll('.mc'), function (mc) { if (mc._ir) mc._ir(); });
  }).catch(function () {});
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
