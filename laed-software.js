/* ─────────────────────────────────────────────────────────────
   LAED · CATÁLOGO DE SOFTWARE CON LOGOS AUTOMÁTICOS (laed-software.js)

   LAEDSoftware.cargar() → Promise<{ categorias, software }>
     1. Lee img/software/logos.json (lo genera la acción de GitHub al
        subir un logo). Si no existe, usa img/software/catalogo.json.
     2. A cada programa sin logo le busca el archivo con la nomenclatura
        <categoria>--<slug>.svg|webp|png. Así un logo recién subido se
        ve aunque la acción todavía no haya corrido.
   LAEDSoftware.icono(s, clase) → HTML del logo o de un monograma.
   Nomenclatura: img/software/LEEME.md
   ───────────────────────────────────────────────────────────── */
(function (global) {
  'use strict';
  var yo = document.currentScript && document.currentScript.src;
  var RAIZ = yo ? yo.replace(/laed-software\.js(\?.*)?$/, '') : './';
  var EXT = ['svg', 'webp', 'png'];
  var memo = null;

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function json(ruta) {
    return fetch(RAIZ + ruta, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function existe(url) {
    return new Promise(function (ok) {
      var img = new Image(), t = setTimeout(function () { ok(false); }, 4000);
      img.onload = function () { clearTimeout(t); ok(true); };
      img.onerror = function () { clearTimeout(t); ok(false); };
      img.src = url;
    });
  }
  function buscar(s) {
    var i = 0;
    function sig() {
      if (i >= EXT.length) return Promise.resolve(null);
      var ruta = 'img/software/' + s.categoria + '--' + s.slug + '.' + EXT[i++];
      return existe(RAIZ + ruta).then(function (si) { return si ? ruta : sig(); });
    }
    return sig();
  }
  function iniciales(nombre) {
    var p = String(nombre || '?').replace(/^(Autodesk|Adobe|Maxon|Toon Boom)\s+/i, '').split(/[\s-]+/).filter(Boolean);
    return (p.length > 1 ? p[0][0] + p[1][0] : p[0].slice(0, 2)).toUpperCase();
  }

  function cargar() {
    if (memo) return memo;
    var deManifiesto = true;   // logos.json ya dice qué logos existen: no hace falta buscar archivos uno por uno
    memo = json('img/software/logos.json').catch(function () { deManifiesto = false; return json('img/software/catalogo.json'); }).then(function (d) {
      var cats = (d.categorias || []).slice();
      var sw = (d.software || []).map(function (s) { return Object.assign({}, s); });
      sw.forEach(function (s) {
        if (!cats.some(function (c) { return c.id === s.categoria; })) cats.push({ id: s.categoria, es: s.categoria, en: s.categoria });
      });
      return Promise.all(sw.map(function (s) {
        return (s.logo ? Promise.resolve(s.logo) : (deManifiesto ? Promise.resolve(null) : buscar(s))).then(function (r) { s.logo = r ? RAIZ + r : null; });
      })).then(function () { return { categorias: cats, software: sw }; });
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
