/* LAED · Avisos legales: ventanas de Privacidad, Términos, Cookies y Derechos ARCO.
   Abrir: cualquier elemento con data-legal="privacidad|terminos|cookies|arco".
   Cerrar: botón con data-legal-cerrar, clic fuera de la ventana o Esc. */
function openLegal(id) {
  document.querySelectorAll('.legal-modal.active').forEach(function (m) { m.classList.remove('active'); });
  var m = document.getElementById('legal-' + id);
  if (!m) return;
  m.classList.add('active');
  m.querySelector('.legal-modal-box').scrollTop = 0;
  document.body.style.overflow = 'hidden';
}
function closeLegal() {
  document.querySelectorAll('.legal-modal.active').forEach(function (m) { m.classList.remove('active'); });
  document.body.style.overflow = '';
}
(function () {
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-legal]');
    if (a) { e.preventDefault(); openLegal(a.getAttribute('data-legal')); return; }
    if (e.target.closest('[data-legal-cerrar]')) closeLegal();
  });
  document.querySelectorAll('.legal-modal').forEach(function (m) {
    m.addEventListener('click', function (e) { if (e.target === m) closeLegal(); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLegal(); });
})();
