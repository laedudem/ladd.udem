/* LAED · Plan de estudios y optativas: cada etapa y cada área es un acordeón independiente */
(function () {
  [].forEach.call(document.querySelectorAll('#plan .pl-area-h'), function (b) {
    var area = b.closest('.pl-area');
    b.addEventListener('click', function () {
      var abre = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', abre ? 'true' : 'false');
      area.classList.toggle('abierta', abre);
    });
  });
  document.getElementById('plan') && document.getElementById('plan').classList.add('js');
})();
(function () {
  var sec = document.getElementById('optativas'); if (!sec) return;
  sec.classList.add('js-op');
  [].forEach.call(sec.querySelectorAll('.op-h'), function (b) {
    b.addEventListener('click', function () { b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') === 'true' ? 'false' : 'true'); });
  });
})();
