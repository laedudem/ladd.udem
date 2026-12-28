/* LAED · Egresados trabajando en: franja de logos con desplazamiento lento y continuo.
   - Duplica los logos (copias ocultas para lectores de pantalla) para que la cinta no tenga corte.
   - Se mueve igual en PC, tablet y móvil. No se detiene al pasar el cursor (en PC la franja cruza toda la
     pantalla y el cursor la detenía en cuanto quedaba encima); en su lugar hay un botón Pausar/Reanudar
     (WCAG 2.2.2: todo movimiento continuo de más de 5 s debe poder pausarse).
   - Si el dispositivo pide reducir el movimiento, queda fija, sin copias, y se puede deslizar a mano;
     si esa preferencia cambia con la página abierta, la franja se ajusta sin recargar.
   Se carga antes de logos.js para que las copias también se dimensionen. */
(function () {
  var grid = document.getElementById('estudios-grid'); if (!grid) return;
  var marq = grid.parentNode, btn = document.getElementById('est-pausa');
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var originales = [].slice.call(grid.children), pausada = false;

  function en() { return document.documentElement.lang === 'en'; }
  function etiqueta() {
    if (!btn) return;
    btn.querySelector('.est-pausa-txt').textContent = pausada ? (en() ? 'Play' : 'Reanudar') : (en() ? 'Pause' : 'Pausar');
    btn.querySelector('.est-pausa-ico').textContent = pausada ? '▶' : '❚❚';
    btn.setAttribute('aria-label', pausada ? (en() ? 'Play the alumni logos' : 'Reanudar los logos de egresados') : (en() ? 'Pause the alumni logos' : 'Pausar los logos de egresados'));
  }
  function iniciar() {
    if (!grid.querySelector('[data-copia]')) originales.forEach(function (c) {
      var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); k.setAttribute('data-copia', '');
      var im = k.querySelector('img'); if (im) { im.alt = ''; im.removeAttribute('data-en-alt'); }
      grid.appendChild(k);
    });
    marq.classList.remove('est-quieto'); grid.classList.add('est-anim');
    if (btn) btn.hidden = false;
  }
  function fija() {
    [].forEach.call(grid.querySelectorAll('[data-copia]'), function (k) { k.remove(); });
    grid.classList.remove('est-anim'); marq.classList.add('est-quieto');
    if (btn) btn.hidden = true;
  }
  function aplicar() { if (mq.matches) fija(); else iniciar(); }

  if (btn) btn.addEventListener('click', function () {
    pausada = !pausada; marq.classList.toggle('est-pausa', pausada); etiqueta();
  });
  if (mq.addEventListener) mq.addEventListener('change', aplicar); else if (mq.addListener) mq.addListener(aplicar);
  new MutationObserver(etiqueta).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  aplicar(); etiqueta();
})();
