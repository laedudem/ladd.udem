/* Movido del HTML de la página (29/12/2026) para poder usar una política de seguridad de contenido (CSP) sin scripts en línea. */
(function(){
  LAEDAuth.guard({
    titulo: 'Bienvenido a <span>ExLAED</span>',
    texto: 'Ingresa con tu cuenta de Comunidad LAED para entrar a la red de ExLAED.',
    textoEn: 'Sign in with your LAED Community account to enter the LAED alumni network.',
    onReady: function(s){
      document.getElementById('who').textContent = s.correo + ' · ' + LAEDAuth.perfiles[s.perfil];
      document.getElementById('hello').innerHTML = 'Sesión iniciada con <b></b>';
      document.querySelector('#hello b').textContent = s.correo;
      if (s.perfil === 'alumno') document.body.classList.add('is-alumno');
    }
  });
  document.getElementById('out').addEventListener('click', function(){ LAEDAuth.signOut(); location.reload(); });
})();
