/* LAED · Encabezado: el título ocupa exactamente el ancho del contenido, en una línea */
(function () {
  var h = document.querySelector('#hero h1.htitle'); if (!h) return;
  function ajusta() {   // el texto ocupa exactamente el ancho del contenedor común (el mismo de las tarjetas de trayectoria)
    h.style.fontSize = '';
    var cont = h.parentNode, cs = getComputedStyle(cont), disp = cont.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var r = document.createRange(); r.selectNodeContents(h);
    var w = r.getBoundingClientRect().width, fs = parseFloat(getComputedStyle(h).fontSize);
    if (w > 0) h.style.fontSize = (Math.floor(fs * disp / w * 100) / 100) + 'px';
  }
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(ajusta, 80); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajusta); else ajusta();
  new MutationObserver(function () { setTimeout(ajusta, 0); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();

/* LAED · Video de fondo del encabezado.
   - No compite con la carga: empieza hasta que la página terminó de cargar (el póster se ve desde el inicio).
   - Se reproduce en silencio, en bucle y sin controles. Si el navegador no lo permite (iOS en modo de bajo consumo,
     ahorro de datos), se queda el póster y se vuelve a intentar con el primer toque o desplazamiento.
   - Con «reducir movimiento» o ahorro de datos / conexión 2G, solo se muestra el póster. */
(function () {
  var v = document.getElementById('hero-video'); if (!v) return;
  v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.playsInline = true;
  var c = navigator.connection || {};
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || c.saveData || /(^|-)2g$/.test(c.effectiveType || '')) return;
  function intenta() {
    var p = v.play();
    if (p && p.then) p.then(function () { v.classList.add('reproduciendo'); }, espera);
  }
  function espera() {   // reproducción automática bloqueada: queda el póster y se reintenta con la primera interacción
    var una = function () { ['pointerdown', 'touchstart', 'keydown', 'scroll'].forEach(function (t) { removeEventListener(t, una, true); }); intenta(); };
    ['pointerdown', 'touchstart', 'keydown', 'scroll'].forEach(function (t) { addEventListener(t, una, { capture: true, passive: true }); });
  }
  function inicia() {
    // Navegadores que no respetan media en <source> (Chrome y Firefox anteriores a la versión 120) tomarían siempre la
    // primera: se quita la versión para pantallas angostas cuando no corresponde.
    var m = v.querySelector('source[media]');
    if (m && window.matchMedia && !matchMedia(m.getAttribute('media')).matches) m.remove();
    v.preload = 'auto'; v.load(); intenta();
  }
  if (document.readyState === 'complete') setTimeout(inicia, 0); else addEventListener('load', function () { setTimeout(inicia, 0); }, { once: true });
  // Fuera de pantalla se pausa para no gastar batería; al volver, sigue.
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) {
    if (!v.classList.contains('reproduciendo')) return;
    if (e[0].isIntersecting) v.play().catch(function () {}); else v.pause();
  }).observe(v);
  document.addEventListener('visibilitychange', function () {
    if (!v.classList.contains('reproduciendo')) return;
    if (document.hidden) v.pause(); else v.play().catch(function () {});
  });
})();
