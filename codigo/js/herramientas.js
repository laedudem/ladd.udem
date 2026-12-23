/* LAED · Herramientas de la industria: la lista completa se arma con img/software/catalogo.json
   (nombre, categoría, logo y descripción en español e inglés). Para agregar un programa no hace
   falta tocar este archivo ni el HTML: ver img/software/LEEME.md */
(function () {
  if (!window.LAEDSoftware) return;
  var lista = document.getElementById('tool-list'); if (!lista) return;
  var D = null;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function en() { return document.documentElement.lang === 'en'; }
  function cat(id) { var c = D.categorias.filter(function (x) { return x.id === id; })[0]; return c ? (en() ? c.en : c.es) : ''; }
  function pintar() {
    lista.innerHTML = D.software.map(function (s) {
      var icono = s.logo
        ? '<img src="' + esc(s.logo) + '" alt="' + esc(s.nombre) + '">'
        : '<span class="sw-mono" aria-hidden="true">' + esc(LAEDSoftware.iniciales(s.nombre)) + '</span>';
      return '<div class="tool-row" data-sw="' + esc(s.slug) + '"><div class="tool-icon-box">' + icono + '</div><div>' +
        '<div class="tool-name">' + esc(s.nombre) + '<span class="tool-cat">' + esc(cat(s.categoria)) + '</span></div>' +
        '<div class="tool-desc">' + esc((en() ? s.en : s.es) || cat(s.categoria)) + '</div></div></div>';
    }).join('');
    // Logo que no carga (nombre mal escrito o archivo faltante): se muestra el monograma
    [].forEach.call(lista.querySelectorAll('.tool-icon-box img'), function (img) {
      img.addEventListener('error', function () {
        var s = D.software.filter(function (x) { return x.nombre === img.alt; })[0];
        img.outerHTML = '<span class="sw-mono" aria-hidden="true">' + esc(LAEDSoftware.iniciales(s ? s.nombre : img.alt)) + '</span>';
      });
    });
  }
  LAEDSoftware.cargar().then(function (d) {
    D = d; pintar();
    new MutationObserver(pintar).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }).catch(function () {});
})();
