/* ─────────────────────────────────────────────────────────────
   LAED · CATÁLOGO DE SOFTWARE (laed-software.js)
   Lee img/software/catalogo.json: la única lista de programas del sitio.
   Cada programa indica su logo con el campo "logo" (nombre del archivo
   dentro de img/software/). Si "logo" está vacío se muestra un monograma
   con sus iniciales. Guía: img/software/LEEME.md

   LAEDSoftware.cargar() → Promise<{ categorias, software }>
   LAEDSoftware.icono(s, clase) → HTML del logo o del monograma
   ───────────────────────────────────────────────────────────── */
(function (global) {
  'use strict';
  var yo = document.currentScript && document.currentScript.src;
  var RAIZ = yo ? yo.replace(/(codigo\/js\/)?laed-software\.js(\?.*)?$/, '') : './';
  var memo = null;

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iniciales(nombre) {
    var p = String(nombre || '?').replace(/^(Autodesk|Adobe|Maxon|Toon ?Boom)\s+/i, '').split(/[\s-]+/).filter(Boolean);
    return (p.length > 1 ? p[0][0] + p[1][0] : p[0].slice(0, 2)).toUpperCase();
  }

  function cargar() {
    if (memo) return memo;
    memo = fetch(RAIZ + 'img/software/catalogo.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        var cats = (d.categorias || []).slice();
        var sw = (d.software || []).filter(function (s) { return s && s.slug && s.nombre; }).map(function (s) {
          var o = Object.assign({}, s);
          var archivo = String(o.logo || '').trim().replace(/^.*\//, '');
          o.logo = /^[\w .()-]+\.(svg|png|webp|jpe?g)$/i.test(archivo) ? RAIZ + 'img/software/' + encodeURIComponent(archivo) : null;
          o.sinLogo = archivo === '-';   // «-»: sin logo todavía; se muestran las iniciales y no se buscan archivos
          if (o.categoria && !cats.some(function (c) { return c.id === o.categoria; })) cats.push({ id: o.categoria, es: o.categoria, en: o.categoria });
          return o;
        });
        return { categorias: cats, software: sw };
      });
    return memo;
  }

  function icono(s, clase) {
    return s.logo
      ? '<img class="' + esc(clase || '') + '" src="' + esc(s.logo) + '" alt="" loading="lazy">'
      : '<span class="sw-mono ' + esc(clase || '') + '" aria-hidden="true">' + esc(iniciales(s.nombre)) + '</span>';
  }

  global.LAEDSoftware = { cargar: cargar, icono: icono, iniciales: iniciales, raiz: RAIZ };
})(window);
