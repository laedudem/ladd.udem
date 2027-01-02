/* LAED · Videos: reproducción en móvil, carga diferida, respaldo si falta un archivo y video de fondo por sección */
/* Videos fuera de la primera pantalla (Campo profesional y llamado final «Tu historia empieza aquí»).
   - Cada uno tiene poster: aunque el teléfono no reproduzca (ahorro de batería, ahorro de datos, red lenta) se ve su primer cuadro.
   - Se descargan al acercarse; se reproducen en silencio y en bucle; se pausan al salir de la vista.
   - Si no arrancan, reintentan: al terminar de cargar, a los 5 s con una recarga, al tocar o desplazar la página y al volver a la pestaña.
   - El llamado final usa ./videos/cta-final-movil.mp4 en pantallas de hasta 767 px (atributo media del <source>). */
(function () {
  var vs = [].slice.call(document.querySelectorAll('video[data-lazy-video]'));
  if (!vs.length) return;
  function play(v) {
    if (v.dataset.enVista !== '1') return;
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  function vigila(v) {   // si a los 5 s sigue sin datos, recarga una vez
    clearTimeout(v._t);
    v._t = setTimeout(function () {
      if (v.dataset.enVista === '1' && v.readyState < 2 && !v._recargado) { v._recargado = true; v.load(); play(v); }
    }, 5000);
  }
  function cargar(v) {
    if (v.dataset.cargado) return;
    // Chrome y Firefox anteriores a la versión 120 no respetan media en <source>: se quita la versión para celular si no corresponde
    [].forEach.call(v.querySelectorAll('source[media]'), function (s) { if (window.matchMedia && !matchMedia(s.getAttribute('media')).matches) s.remove(); });
    v.dataset.cargado = '1'; v.preload = 'auto'; v.load();
  }
  vs.forEach(function (v) {
    ['loadeddata', 'canplay'].forEach(function (ev) { v.addEventListener(ev, function () { if (v.paused) play(v); }); });
    v.addEventListener('stalled', function () { vigila(v); });
    // Todas las fuentes fallaron: reintenta una vez; si vuelve a fallar y no hay poster, la tarjeta usa su fondo de respaldo
    var fuentes = v.querySelectorAll('source'), ultima = fuentes[fuentes.length - 1];
    var falla = function () {
      if (!v._reintento) { v._reintento = true; setTimeout(function () { v.load(); play(v); }, 2000); return; }
      var card = v.closest('.campo-card'); if (card && !v.getAttribute('poster')) card.classList.add('sin-video');
    };
    if (ultima) ultima.addEventListener('error', falla); else v.addEventListener('error', falla);
  });
  var t;
  function reintentar() {
    clearTimeout(t);
    t = setTimeout(function () { vs.forEach(function (v) { if (v.dataset.enVista === '1' && v.paused) { cargar(v); play(v); } }); }, 150);
  }
  ['touchend', 'click', 'scroll'].forEach(function (ev) { document.addEventListener(ev, reintentar, { passive: true }); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) reintentar(); });
  if (!('IntersectionObserver' in window)) { vs.forEach(function (v) { v.dataset.enVista = '1'; cargar(v); play(v); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { v.dataset.enVista = '1'; cargar(v); play(v); vigila(v); }
      else { v.dataset.enVista = '0'; clearTimeout(v._t); if (!v.paused) v.pause(); }
    });
  }, { rootMargin: '300px 0px' });
  vs.forEach(function (v) { io.observe(v); });
})();
/* Video de fondo por sección (data-video="on"): carga diferida; si falta el archivo o se pide menos movimiento, no se muestra */
(function () {
  var vids = [].slice.call(document.querySelectorAll('.sec-video[data-video="on"] > video.sec-video-bg'));
  if (!vids.length || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  function carga(v) {
    if (v.dataset.cargado) return; v.dataset.cargado = '1';
    [['webm', 'video/webm'], ['mp4', 'video/mp4']].forEach(function (f) {
      var src = v.getAttribute('data-src-' + f[0]); if (!src) return;
      var s = document.createElement('source'); s.src = src; s.type = f[1]; v.appendChild(s);
    });
    var sec = v.parentNode, ultimo = v.lastElementChild;
    v.addEventListener('loadeddata', function () { v.classList.add('listo'); sec.classList.add('con-video'); v.play().catch(function () {}); });
    if (ultimo) ultimo.addEventListener('error', function () { v.remove(); });
    v.load();
  }
  if (!('IntersectionObserver' in window)) { vids.forEach(carga); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { carga(v); if (v.classList.contains('listo')) v.play().catch(function () {}); }
      else if (!v.paused) v.pause();
    });
  }, { rootMargin: '200px 0px' });
  vids.forEach(function (v) { v.muted = true; v.autoplay = true; io.observe(v); });
})();
