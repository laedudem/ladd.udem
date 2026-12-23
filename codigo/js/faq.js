/* LAED · Preguntas frecuentes: una respuesta abierta a la vez, operable con teclado */
(function () {
  var items = [].slice.call(document.querySelectorAll('.faq-item'));
  function sync() {
    items.forEach(function (item) {
      var q = item.querySelector('.faq-q'), a = item.querySelector('.faq-a'); if (!q || !a) return;
      var o = item.classList.contains('open');
      q.setAttribute('aria-expanded', o ? 'true' : 'false');
      a.style.maxHeight = o ? (a.scrollHeight + 'px') : '';
    });
  }
  function alternar(item) {
    var estaba = item.classList.contains('open');
    items.forEach(function (i) { i.classList.remove('open'); });
    if (!estaba) item.classList.add('open');
    sync();
  }
  items.forEach(function (item, i) {
    var q = item.querySelector('.faq-q'), a = item.querySelector('.faq-a'); if (!q || !a) return;
    a.id = a.id || ('faq-a-' + i);
    q.setAttribute('role', 'button'); q.setAttribute('tabindex', '0'); q.setAttribute('aria-controls', a.id);
    q.setAttribute('aria-expanded', item.classList.contains('open') ? 'true' : 'false');
    q.addEventListener('click', function () { alternar(item); });
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(item); } });
  });
})();
