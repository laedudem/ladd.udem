/* LAED · PARALLAX: el cartel se desplaza un poco más lento que la página (efecto parallax).
   Solo mientras la sección está en pantalla; se desactiva si el sistema pide menos movimiento. */
(function () {
  var sec = document.getElementById('parallax'); if (!sec) return;
  var img = sec.querySelector('.plx-arte img'); if (!img) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var activo = false, pend = false;
  function mover() {
    pend = false;
    var r = sec.getBoundingClientRect(), h = window.innerHeight;
    var p = (r.top + r.height / 2 - h / 2) / (h + r.height);      // -0.5 … 0.5
    img.style.setProperty('--plx-y', (p * -48).toFixed(1) + 'px');
  }
  function enScroll() { if (activo && !pend) { pend = true; requestAnimationFrame(mover); } }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { activo = es[0].isIntersecting; if (activo) mover(); }).observe(sec);
  } else { activo = true; }
  window.addEventListener('scroll', enScroll, { passive: true });
  window.addEventListener('resize', enScroll);
})();

