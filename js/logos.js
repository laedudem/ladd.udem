/* LAED · Egresados trabajando en y Festivales: cada logo ocupa la misma fracción de su celda, sin deformarse */
(function () {
  var AREA = { 'est-card': 0.5, 'fest-card': 0.62 };
  function ajusta(img) {
    var box = img.parentNode, r = img.naturalWidth / img.naturalHeight;
    if (!r || !isFinite(r) || !box.clientWidth) return;
    var bw = box.clientWidth, bh = box.clientHeight, A = (AREA[box.className.split(' ')[0]] || 0.55) * bw * bh;
    var w = Math.sqrt(A * r), h = w / r;
    if (w > bw) { w = bw; h = w / r; }
    if (h > bh) { h = bh; w = h * r; }
    img.style.width = Math.round(w) + 'px'; img.style.height = Math.round(h) + 'px';
  }
  var imgs = [].slice.call(document.querySelectorAll('#estudios-grid .est-card img, #festivales-grid .fest-card img'));
  imgs.forEach(function (img) {
    if (img.complete && img.naturalWidth) ajusta(img); else img.addEventListener('load', function () { ajusta(img); });
  });
  var t; window.addEventListener('resize', function () { cancelAnimationFrame(t); t = requestAnimationFrame(function () { imgs.forEach(ajusta); }); });
})();
