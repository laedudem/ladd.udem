// Muestra la etiqueta «Entorno de prueba» solo en la vista previa (comunidad-laed-pruebas).
(function () {
  var e = document.getElementById('c-prueba');
  if (e && window.LAED_FIREBASE && window.LAED_FIREBASE.entorno === 'pruebas') e.hidden = false;
})();
