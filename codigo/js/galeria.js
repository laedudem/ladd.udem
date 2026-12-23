/* LAED · Galería de alumnos: filtros por disciplina y vista ampliada (clic, Enter o Espacio; cierra con ×, clic fuera o Esc) */
(function () {
  var modal = document.getElementById('gal-modal'); if (!modal) return;
  var filtros = [].slice.call(document.querySelectorAll('.gal-filter'));
  var obras = [].slice.call(document.querySelectorAll('.gal-item'));
  var cerrarBtn = modal.querySelector('.gal-modal-close');

  filtros.forEach(function (b) {
    b.setAttribute('aria-pressed', b.classList.contains('active') ? 'true' : 'false');
    b.addEventListener('click', function () {
      var f = b.getAttribute('data-filter');
      filtros.forEach(function (x) { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      obras.forEach(function (o) { o.style.display = (f === 'all' || o.getAttribute('data-filter') === f) ? '' : 'none'; });
    });
  });

  function abrir(o) {
    document.getElementById('gal-modal-img').src = o.querySelector('img').src;
    document.getElementById('gal-modal-name').textContent = o.querySelector('.gal-name').textContent;
    document.getElementById('gal-modal-tech').textContent = o.querySelector('.gal-tech').textContent;
    modal.classList.add('active');
  }
  function cerrar() { modal.classList.remove('active'); }
  function teclas(fn) { return function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }; }

  obras.forEach(function (o) {
    var img = o.querySelector('img'), n = o.querySelector('.gal-name');
    o.setAttribute('role', 'button'); o.setAttribute('tabindex', '0');
    if (img && img.alt) o.setAttribute('aria-label', img.alt); else if (n) o.setAttribute('aria-label', 'Ver ' + n.textContent.trim());
    o.addEventListener('click', function () { abrir(o); });
    o.addEventListener('keydown', teclas(function () { abrir(o); }));
  });
  if (cerrarBtn) {
    cerrarBtn.setAttribute('role', 'button'); cerrarBtn.setAttribute('tabindex', '0'); cerrarBtn.setAttribute('aria-label', 'Cerrar');
    cerrarBtn.addEventListener('click', cerrar);
    cerrarBtn.addEventListener('keydown', teclas(cerrar));
  }
  modal.addEventListener('click', function (e) { if (e.target === modal) cerrar(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
})();
