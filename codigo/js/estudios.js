/* LAED · Egresados trabajando en: franja de logos con desplazamiento lento y continuo.
   Duplica los logos (copias ocultas para lectores de pantalla) para que la cinta no tenga corte.
   Se pausa al pasar el mouse, al enfocar con teclado o al tocar; con «reducir movimiento» queda fija
   y se puede deslizar a mano. Se carga antes de logos.js para que las copias también se dimensionen. */
(function () {
  var grid = document.getElementById('estudios-grid'); if (!grid) return;
  var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (quieto) { grid.parentNode.classList.add('est-quieto'); return; }
  [].slice.call(grid.children).forEach(function (c) {
    var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true');
    var im = k.querySelector('img'); if (im) { im.alt = ''; im.removeAttribute('data-en-alt'); }
    grid.appendChild(k);
  });
  grid.classList.add('est-anim');
  var marq = grid.parentNode;
  marq.addEventListener('touchstart', function () { marq.classList.toggle('est-pausa'); }, { passive: true });
})();
