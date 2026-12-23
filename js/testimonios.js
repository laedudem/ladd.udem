/* LAED · Testimonios: si existe img/testimonios/<nombre>.jpg|webp|png, la foto reemplaza las iniciales.
   (La imagen de prueba no lleva loading="lazy": sin estar en la página, el navegador no la descargaría.) */
(function(){
  document.querySelectorAll('.test-photo[data-foto]').forEach(function(box){
    var exts=['jpg','webp','png'],i=0,slug=box.getAttribute('data-foto');
    (function probar(){
      if(i>=exts.length)return;
      var img=new Image();img.alt=box.getAttribute('data-nombre')||'';
      img.onload=function(){box.appendChild(img);box.classList.add('con-foto');};
      img.onerror=probar;img.src='./img/testimonios/'+slug+'.'+exts[i++];
    })();
  });
})();
