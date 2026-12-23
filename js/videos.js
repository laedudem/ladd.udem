/* LAED · Videos: reproducción en móvil, carga diferida, respaldo si falta un archivo y video de fondo por sección */
/* Campo profesional: reintenta la reproducción automática en navegadores móviles */
(function(){
  var videos = document.querySelectorAll('.campo-video');
  function tryPlay(v){
    var p = v.play();
    if (p && typeof p.catch === 'function') p.catch(function(){});
  }
  videos.forEach(function(v){
    var ok = function(){ if (v.dataset.enVista === '1') tryPlay(v); };
    if (v.readyState >= 2) ok();
    v.addEventListener('loadeddata', ok);
    v.addEventListener('canplay', ok);
  });
  ['touchstart','click'].forEach(function(evt){
    document.addEventListener(evt, function retry(){
      videos.forEach(function(v){ if (v.paused && v.dataset.enVista === '1') tryPlay(v); });
    }, { once: true, passive: true });
  });
})();
/* Campo profesional: si un video no existe, la tarjeta muestra el fondo de respaldo */
(function () {
  document.querySelectorAll('.campo-video').forEach(function(v){
    var card=v.closest('.campo-card'), srcs=v.querySelectorAll('source'), fallidas=0;
    var marca=function(){if(card)card.classList.add('sin-video');};
    srcs.forEach(function(sr){sr.addEventListener('error',function(){fallidas++;if(fallidas>=srcs.length)marca();});});
    v.addEventListener('error',marca);
    if(v.networkState===3)marca();
  });
})();
/* Videos fuera de la primera pantalla (llamado final y Campo profesional): se descargan al acercarse,
   se reproducen en silencio y en bucle como el video del encabezado, y se pausan al salir de la vista. */
(function () {
  var vs = [].slice.call(document.querySelectorAll('video[data-lazy-video]'));
  function play(v) {
    v.muted = true; v.playsInline = true; v.autoplay = true;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  vs.forEach(function (v) {
    v.addEventListener('canplay', function () { if (v.dataset.enVista === '1' && v.paused) play(v); });
  });
  if (!('IntersectionObserver' in window)) { vs.forEach(function (v) { v.dataset.enVista = '1'; v.preload = 'auto'; play(v); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { v.dataset.enVista = '1'; if (v.preload === 'none') v.preload = 'auto'; play(v); }
      else { v.dataset.enVista = '0'; if (!v.paused) v.pause(); }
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
