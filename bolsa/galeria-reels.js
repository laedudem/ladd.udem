/* Galería de reels y portafolios de artistas que empiezan su carrera.
   Cada referencia se verificó en su fuente en diciembre de 2026: el enlace abre,
   el trabajo es de quien lo firma y el nivel es el que declara la persona o su escuela.
   Las miniaturas son las que publica cada plataforma (Vimeo, YouTube, ArtStation,
   The Rookies, ArtCenter); si alguna deja de cargar, la tarjeta muestra un respaldo.
   Para agregar o quitar una referencia basta con editar REFERENCIAS. */
(function (global) {
  'use strict';

  var DISCIPLINAS = [
    ['character', 'Character Artist'],
    ['creature', 'Creature Artist'],
    ['environment', 'Environment Artist'],
    ['prop', 'Prop Artist'],
    ['game', 'Game Artist'],
    ['unreal', 'Unreal Artist'],
    ['techart', 'Technical Artist'],
    ['anim3d', '3D Character Animator'],
    ['anim2d', '2D Animator'],
    ['rigging', 'Rigging Artist'],
    ['cfx', 'Character FX / CFX'],
    ['fx', 'FX Artist'],
    ['houdini', 'Houdini Artist'],
    ['concept', 'Concept Artist'],
    ['visdev', 'Visual Development'],
    ['storyboard', 'Storyboard Artist'],
    ['motion', 'Motion Graphics'],
    ['lighting', '3D Lighting Artist'],
    ['lookdev', 'Look Development / Surfacing'],
    ['texture', 'Texture Artist'],
    ['generalist', '3D Generalist'],
    ['comp', 'Compositing Artist'],
    ['matte', 'Matte Painter']
  ];

  var RK = 'https://d3stdg5so273ei.cloudfront.net/';
  var vimeoImg = function (h) { return 'https://i.vimeocdn.com/video/' + h + '-d_640x360?region=us'; };
  var ytImg = function (id) { return 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; };

  var REFERENCIAS = [
    { nombre: 'Sofia Malpeli', disc: ['character'], nivel: 'Último año', escuela: 'Escape Studios · Londres',
      img: 'https://cdnb.artstation.com/p/assets/covers/images/093/920/661/smaller_square/sofia-malpeli-sofia-malpeli-23100306-render-07.jpg?1763942076',
      url: 'https://www.artstation.com/artwork/4NKPEY', fuente: 'ArtStation',
      obs: 'Personaje esculpido en ZBrush para su proyecto de especialización: anatomía de un cuerpo poco representado en videojuegos, tela y piel con microdetalle. Explica qué quería resolver con la pieza.' },
    { nombre: 'Crystal Rose', disc: ['character', 'creature'], nivel: 'Recién egresada', escuela: 'Full Sail University · EUA',
      img: RK + 'CrystalBivins/2023-05-15/408198/1400xAUTO/MainImage-CrystalBivins-crop.png',
      url: 'https://www.therookies.co/entries/21517', fuente: 'The Rookies',
      obs: 'Personajes realistas con estudios de anatomía humana y de criatura y de expresión facial, más un modelo que puedes girar en un visor 3D.' },
    { nombre: 'Jonas Westerholm', disc: ['game', 'character', 'creature'], nivel: 'Estudiante', escuela: 'The Game Assembly · Estocolmo',
      img: RK + 'JonasWesterholm/2024-06-01/658532/1400xAUTO/TheRookiesThumbnail9-JonasWesterholm-crop.jpg',
      url: 'https://www.therookies.co/entries/28555', fuente: 'The Rookies', video: { p: 'youtube', id: '4mYrIHgEIkA' },
      obs: 'Personajes y criaturas estilizados de un curso de portafolio de 14 semanas: un basilisco con pinceles propios para las escamas y un caballero con armadura, montados en escena.' },
    { nombre: 'Dayell de Graaf', disc: ['creature'], nivel: 'Egresado', escuela: 'Howest DAE · Bélgica',
      img: RK + 'dayellcolin/2024-05-25/878624/1400xAUTO/dayell-colin-dayell-colin-newlevelsequence-0004-dayellcolin-crop.jpg',
      url: 'https://www.therookies.co/entries/30097', fuente: 'The Rookies',
      obs: 'Proyectos de anatomía animal, grooming y creación de criaturas pensados para juegos, publicidad y VFX. Enlaza ArtStation y Sketchfab para ver los modelos completos.' },
    { nombre: 'Axel Bernard', disc: ['environment'], nivel: 'Estudiante', escuela: 'New3dge · París',
      img: RK + 'BERNOUP/2024-05-30/079187/1400xAUTO/Thumbnail-BERNOUP-crop.jpg',
      url: 'https://www.therookies.co/entries/32450', fuente: 'The Rookies',
      obs: 'Sus entornos favoritos al cerrar el tercer año; junto al render final muestra el modelado y el texturizado de los assets que arman cada escena.' },
    { nombre: 'Jordan Douglas', disc: ['environment', 'unreal'], nivel: 'En formación', escuela: 'Think Tank Training Centre · en línea',
      img: RK + 'jordandouglas/2023-05-31/651480/1400xAUTO/Rookies_TN-jordandouglas-crop.png',
      url: 'https://www.therookies.co/entries/22484', fuente: 'The Rookies', video: { p: 'youtube', id: 'kZDkG4WqFCw' },
      obs: 'Cada entorno llega con progresión, breakdown, tablero de referencias y materiales: modelado en Autodesk Maya, texturas en Substance 3D Designer y Painter y escena en Unreal Engine 5.' },
    { nombre: 'Harry Amatt', disc: ['prop', 'game'], nivel: 'Busca su primer puesto junior', escuela: 'Escape Studios · Londres',
      img: 'https://cdna.artstation.com/p/assets/covers/images/102/838/716/smaller_square/harry-amatt-harry-amatt-thumbnailgamesartist.jpg?1790768911',
      url: 'https://www.artstation.com/artwork/1Nmeo8', fuente: 'ArtStation',
      obs: 'Una radio militar, su proyecto de especialización: detalle hiperrealista con un flujo de assets horneados para tiempo real. El breakdown del proceso se publicó en GamesArtist.' },
    { nombre: 'Anaïs Mureddu', disc: ['prop', 'game', 'texture'], nivel: 'Estudiante', escuela: 'Game Sup · Lyon',
      img: RK + 'AnaisMureddu/2024-05-27/631276/1400xAUTO/Miniature_Rookies_V3-AnaisMureddu-crop.jpg',
      url: 'https://www.therookies.co/entries/29320', fuente: 'The Rookies',
      obs: 'Props pintados a mano que parten de sus propios concepts; los puedes girar en visores 3D dentro de la entrada.' },
    { nombre: 'Kye Takeuchi-Brown', disc: ['unreal', 'environment', 'game'], nivel: 'Recién egresado', escuela: 'Escape Studios · Londres',
      img: 'https://cdnb.artstation.com/p/assets/covers/images/100/216/789/smaller_square/kye-takeuchi-brown-kye-takeuchi-brown-artstaion-thumbnail.jpg?1782226581',
      url: 'https://www.artstation.com/artwork/zzJnb4', fuente: 'ArtStation',
      obs: 'Vertical slice en Unreal Engine 5 de su proyecto final: fue productor y lead environment artist. Detalla su parte: kit modular, shaders, set dressing e iluminación.' },
    { nombre: 'Cesanne Nooy van der Kolff', disc: ['techart', 'unreal'], nivel: 'Estudiante', escuela: 'Howest DAE · Bélgica',
      img: RK + 'Chapri/2024-05-10/900471/1400xAUTO/MweepTest-Chapri-crop.png',
      url: 'https://www.therookies.co/entries/28424', fuente: 'The Rookies', video: { p: 'youtube', id: 'DpIcKkan7gY' },
      obs: 'El rango de un technical artist: assets procedurales en Houdini, una herramienta en Python para Maya, shaders en Unreal y efectos en tiempo real con Niagara.' },
    { nombre: 'Julian Raia', disc: ['anim3d'], nivel: 'Estudiante', escuela: 'Animum · Málaga', dur: 55,
      img: vimeoImg('2027309715-505aabff3e80624a44b07bbeb3cfee4fb822f070cea2e4f21caca20e61a61b44'),
      url: 'https://vimeo.com/1093856258', fuente: 'Vimeo', video: { p: 'vimeo', id: '1093856258' },
      extra: { url: 'https://www.therookies.co/entries/40391', txt: 'Progresión en The Rookies' },
      obs: 'Menos de un minuto con sus tomas más fuertes. Aclara que, además de animar, resolvió la composición y la iluminación de cada shot.' },
    { nombre: 'Yuki Hosoda', disc: ['anim3d'], nivel: 'Estudiante', escuela: 'Academy of Art University · San Francisco', dur: 62,
      img: vimeoImg('2028909339-9a9dd75f4082d109ad857d6e5b0d741e8260a5b70dabcfa14c679963104d48db'),
      url: 'https://www.therookies.co/entries/42911', fuente: 'The Rookies', video: { p: 'vimeo', id: '1047503537' },
      obs: 'Reel de animación de personajes con diálogo, hecho en Autodesk Maya, que presentó en las Rookie Awards 2025.' },
    { nombre: 'Tayhjana Ramírez', disc: ['anim3d'], nivel: 'Estudiante', escuela: 'UNINTER · Cuernavaca, México',
      img: ytImg('i_UQ-LCzzFc'),
      url: 'https://blogs.uninter.edu.mx/ESCAT/index.php/animation/', fuente: 'Blog de UNINTER', video: { p: 'youtube', id: 'i_UQ-LCzzFc' },
      obs: 'Reel presentado como proyecto final del curso de Diseño y Animación 3D: un punto de comparación cercano, hecho en una universidad mexicana.' },
    { nombre: 'Ivonne Medina', disc: ['rigging', 'techart'], nivel: 'Proyecto final', escuela: 'BCIT · Burnaby, Canadá', dur: 96,
      img: vimeoImg('2002155927-c15eaeedc2ebb4ed83c76a55f48319288c17afc8be905f949e6238821b31e42b'),
      url: 'https://huesito3d.artstation.com/projects/rll13m', fuente: 'ArtStation', video: { p: 'vimeo', id: '1073089616' },
      obs: 'Rigs con atributos de pie, cambio IK/FK en extremidades y columna, deformaciones sine y twist y un rig facial básico, más herramientas en Python para automatizar el trabajo.' },
    { nombre: 'Penny Trevlopoulou', disc: ['cfx', 'lookdev'], nivel: 'Recién egresada', escuela: 'University of the West of Scotland',
      img: RK + 'PennyT/2024-05-30/903686/1400xAUTO/TheRookies_thumb02-PennyT-crop.jpg',
      url: 'https://www.therookies.co/entries/29253', fuente: 'The Rookies', video: { p: 'vimeo', id: '951703653' },
      obs: 'Tela en varias capas y pelaje simulados sobre un personaje ya animado; el vestuario y los accesorios los construyó en Houdini y renderizó en Solaris con Karma XPU.' },
    { nombre: 'Ezvin Manhes', disc: ['fx', 'houdini'], nivel: 'Último año', escuela: 'BRASSART · Francia',
      img: ytImg('_1pn6OJAI7k'),
      url: 'https://www.therookies.co/entries/37478', fuente: 'The Rookies', video: { p: 'youtube', id: '_1pn6OJAI7k' },
      obs: 'Finalista de Rookie of the Year 2025 en Visual Effects. Breakdown por proyecto (agua, fuego, choques, explosiones) con el software de cada paso: Houdini, Solaris, Karma y Nuke.' },
    { nombre: 'Rafael Chaves', disc: ['fx', 'houdini'], nivel: 'Recién egresado', escuela: 'University of Hertfordshire · Reino Unido', dur: 77,
      img: vimeoImg('1995884021-8e6e2f0b875e8519a1736e60067cee315641a6a71f6ca4227cc4c82913e2c7f2'),
      url: 'https://www.therookies.co/entries/33663', fuente: 'The Rookies', video: { p: 'vimeo', id: '906483537' },
      obs: 'Desglosa un efecto de hielo en capas (FLIP, whitewater, RBD y pyro); en otros proyectos explica su render en Mantra y la composición en Nuke.' },
    { nombre: 'Alibek Raiymbekov', disc: ['houdini', 'fx'], nivel: 'Recién egresado', escuela: 'Think Tank Training Centre · Canadá', dur: 90,
      img: vimeoImg('2023695772-ddd3388f2c7310353bd8d4a20b7560babf1ff4c91f5c489f63acd56511261c75'),
      url: 'https://www.sidefx.com/gallery/fx-demoreel-2025-alibek-raiymbekov', fuente: 'Galería de SideFX', video: { p: 'vimeo', id: '1090975092' },
      obs: 'Destrucción y pyro en Houdini con render en Karma XPU, al terminar año y medio de formación. Está publicado en la galería de SideFX.' },
    { nombre: 'Adrián Guzmán', disc: ['houdini', 'fx'], nivel: 'Último año', escuela: 'FX Barcelona Film School', dur: 77,
      img: vimeoImg('1860968275-0e2d97dc4f79053794088e910f2231ac39b935222e7c2a60c5281e10ecad28ad'),
      url: 'https://www.therookies.co/entries/30363', fuente: 'The Rookies', video: { p: 'vimeo', id: '896854710' },
      obs: 'Pyro en Houdini a partir de una escena de referencia de cine; en su entrada suma tsunami, destrucción y pelo con Vellum, compuestos en Nuke.' },
    { nombre: 'Junran Yang', disc: ['concept'], nivel: 'Egresado', escuela: 'ArtCenter College of Design · Pasadena',
      img: 'https://artcenter.media.cleancatalog.io/public/2025-11/1_3.jpg',
      url: 'https://gradshow.artcenter.edu/node/23422', fuente: 'Grad Show de ArtCenter',
      extra: { url: 'https://yangjunrandesign.com/', txt: 'Sitio del artista' },
      obs: 'HEXCORE: entornos y diseños hard surface para una colonia humana en otro planeta, con referencias brutalistas e industriales; combina pintura digital, Blender y 3D Coat.' },
    { nombre: 'Corrie Bergmann', disc: ['concept', 'creature'], nivel: 'Estudiante', escuela: 'CG Spectrum · en línea',
      img: RK + 'rosebee/2024-05-21/815088/1400xAUTO/Alien-rosebee-crop.png',
      url: 'https://www.therookies.co/entries/29247', fuente: 'The Rookies',
      obs: 'Diseño de criaturas que avanza de miniaturas y siluetas a un modelo en ZBrush, ajustado y terminado en Photoshop.' },
    { nombre: 'Ryckie Bian', disc: ['visdev'], nivel: 'Egresado', escuela: 'ArtCenter College of Design · Pasadena',
      img: 'https://artcenter.media.cleancatalog.io/public/2025-11/street2.jpg',
      url: 'https://gradshow.artcenter.edu/node/23276', fuente: 'Grad Show de ArtCenter',
      extra: { url: 'https://rbian.myportfolio.com/turmmite', txt: 'Proyecto completo' },
      obs: 'Turnmite: desarrollo visual para una película animada sobre el sistema de castas de una colonia de termitas.' },
    { nombre: 'Noah Nguyen', disc: ['visdev'], nivel: 'Estudiante', escuela: 'Helsinki',
      img: RK + 'sholokhov09/2024-06-01/234149/1400xAUTO/13a-sholokhov09-crop.jpg',
      url: 'https://www.therookies.co/entries/34532', fuente: 'The Rookies',
      obs: 'Portafolio de visual development para animación centrado en colorscript, color keys y exploración de atmósfera.' },
    { nombre: 'Fiori Sims', disc: ['storyboard'], nivel: 'Egresada', escuela: 'ArtCenter College of Design · Pasadena',
      url: 'https://gradshow.artcenter.edu/node/23518', fuente: 'Grad Show de ArtCenter',
      extra: { url: 'https://fiorisims.myportfolio.com/', txt: 'Portafolio' },
      obs: 'Animatics armados en Storyboard Pro a partir de miniaturas en Procreate, con movimientos de cámara, sonido y timing.' },
    { nombre: 'Elias Rosas', disc: ['anim2d'], nivel: 'Por egresar', escuela: 'SCAD · Savannah',
      img: ytImg('CWKHHFf8v7E'),
      url: 'https://www.therookies.co/entries/34053', fuente: 'The Rookies', video: { p: 'youtube', id: 'CWKHHFf8v7E' },
      obs: 'Escenas de su película de tesis; en cada toma indica su parte: keys, rough animation, tie-downs o lip-sync.' },
    { nombre: 'Joshua Popplewell', disc: ['motion', 'anim2d'], nivel: 'Por egresar', escuela: 'University of Hertfordshire · Reino Unido',
      img: ytImg('Fk_rv1fFWw8'),
      url: 'https://www.therookies.co/entries/34690', fuente: 'The Rookies', video: { p: 'youtube', id: 'Fk_rv1fFWw8' },
      obs: 'Reel de motion graphics y animación 2D de su carrera, acompañado de los concepts de su película de titulación.' },
    { nombre: 'Virak Path', disc: ['motion'], nivel: 'Recién egresado', escuela: '3dsense Media School · Singapur', dur: 63,
      img: vimeoImg('1951003800-b1ea2322b545fca36ed2a0eac6d23903df50dd3c35de5798c43e96df119a6ebe'),
      url: 'https://www.stashmedia.tv/?p=109354', fuente: 'Stash', video: { p: 'vimeo', id: '1030462861' },
      obs: 'Reel de un minuto con trabajos escolares y proyectos propios. La revista Stash lo eligió como Reel of the Month en enero de 2025.' },
    { nombre: 'Nadia Bilbao', disc: ['lighting'], nivel: 'Estudiante de máster', escuela: 'Animum · Málaga', dur: 77,
      img: vimeoImg('1997897241-17dfe5bb01ae4a862c49722ea355204bb3cc80cc9a98ec55079ccea32faea722'),
      url: 'https://vimeo.com/1069550199', fuente: 'Vimeo', video: { p: 'vimeo', id: '1069550199' },
      obs: 'La descripción da el minuto de cada toma y quién hizo la animación o el modelado. Ella firma iluminación y composición en todas, con Autodesk Maya y Arnold.' },
    { nombre: 'Juan Ignacio Traina', disc: ['lighting', 'lookdev'], nivel: 'Reel de formación', escuela: 'Trazos · Madrid', dur: 93,
      img: vimeoImg('2133913173-82d116c473cf533011279da2f2d5c110b19db3a60ad4d39f4d6e863f706b068b'),
      url: 'https://vimeo.com/1173570158', fuente: 'Vimeo', video: { p: 'vimeo', id: '1173570158' },
      obs: 'Iluminación y look development de su formación y de proyectos propios; enumera el software que usa y enlaza su portafolio.' },
    { nombre: 'Laura Suonperä Lozano', disc: ['lookdev', 'texture'], nivel: 'Primer empleo', escuela: 'Lightbox Academy · Madrid',
      img: RK + 'ghost/content/images/2023/08/BeautyEscarabajoHD0171--1--1.jpg',
      url: 'https://www.therookies.co/blog/breakdowns/enhancing-my-portfolio-a-surfacing-artists-journey-in-developing-skills-and-attention-to-detail', fuente: 'Blog de The Rookies', video: { p: 'vimeo', id: '840613716' },
      obs: 'Al egresar entró al equipo de surfacing de Lightbox Animation Studios. En este breakdown cuenta cómo rehízo materiales y paleta de un asset de su portafolio.' },
    { nombre: 'Valeria Molgora', disc: ['texture', 'lookdev'], nivel: 'Recién egresada', escuela: 'Rainbow Academy · Italia',
      img: RK + 'ValeriaMolgora/2024-05-30/403246/1400xAUTO/Molgora_Valeria_3DDP23_Personal_Graduation_Reel_frame007%2B-%2BCopia-ValeriaMolgora-crop.jpg',
      url: 'https://www.therookies.co/entries/32405', fuente: 'The Rookies',
      obs: 'Texturizado y shading en estilos distintos, con texturas procedurales y pintadas a mano en Substance 3D Painter.' },
    { nombre: 'Marc Peskoller', disc: ['generalist', 'texture'], nivel: 'Recién egresado', escuela: 'PIXL VISN · Colonia, Alemania',
      img: RK + 'MarcPeskoller/2024-05-31/744493/1400xAUTO/TEMPLATE_hero_images-MarcPeskoller-crop.jpg',
      url: 'https://www.therookies.co/entries/28940', fuente: 'The Rookies',
      obs: 'Assets hard surface (una nave, un auto de carreras y un pit lane) con texturizado en Substance 3D Painter y Mari; muestra su árbol de nodos.' },
    { nombre: 'Stacey Teves', disc: ['generalist'], nivel: 'Estudiante', escuela: 'Carrera de animación', dur: 102,
      img: vimeoImg('1949989719-e4fa9df039ed9649a01125773fa91a8d73d17169d752c964e529860d7ef3ee2a'),
      url: 'https://vimeo.com/1029618825', fuente: 'Vimeo', video: { p: 'vimeo', id: '1029618825' },
      obs: 'Reel generalista con desglose de 15 piezas: en cada una aclara qué hizo, qué no es suyo y con qué software lo resolvió.' },
    { nombre: 'Rubén Quesada León', disc: ['comp'], nivel: 'Estudiante', escuela: 'Animum · Málaga', dur: 48,
      img: vimeoImg('1977380698-46e1f4b92a2e5e71965c41d62b5febabb91b0c78e49f96d25a82362218a7889e'),
      url: 'https://vimeo.com/1052398828', fuente: 'Vimeo', video: { p: 'vimeo', id: '1052398828' },
      obs: 'Un primer reel de composición, corto y en español. Nombra las técnicas que resolvió en Nuke: rotoscopia, keying, tracking y matchmove y proyecciones con 3D cards.' },
    { nombre: 'Deborah Ihonor', disc: ['comp', 'matte'], nivel: 'Egresada', escuela: 'University of Hertfordshire · Reino Unido',
      img: RK + 'dIhonor/2024-05-30/660352/1400xAUTO/rookiesThumbnail-dIhonor-crop.png',
      url: 'https://www.therookies.co/entries/32284', fuente: 'The Rookies',
      obs: 'Reel de graduación de composición: integración de un matte painting de fondo, clean-up, integración CG y roto, con Nuke y Houdini Solaris.' },
    { nombre: 'Sara Stanoeska', disc: ['matte'], nivel: 'En formación', escuela: 'MattePaint · en línea',
      img: ytImg('_ilDsI7xjw8'),
      url: 'https://www.therookies.co/entries/30356', fuente: 'The Rookies', video: { p: 'youtube', id: '_ilDsI7xjw8' },
      obs: 'Matte paintings en Nuke y Photoshop, como un mar tormentoso, hechos durante un curso de 12 semanas de matte painting.' }
  ];

  /* ───────── Interfaz ───────── */
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var nombreDisc = new Map(DISCIPLINAS);
  var filtro = '';
  var ultimoFoco = null;

  function duracion(s) { return s ? (s < 60 ? s + ' s' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' min') : ''; }
  function iniciales(r) { return r.disc.map(function (d) { return nombreDisc.get(d); })[0].split(/[\s/]+/).map(function (w) { return w[0]; }).join('').slice(0, 3); }

  function tarjeta(r, i) {
    var roles = r.disc.map(function (d) { return nombreDisc.get(d); }).join(' · ');
    var meta = [r.escuela, r.video ? (r.video.p === 'vimeo' ? 'Vimeo' : 'YouTube') : r.fuente, duracion(r.dur)].filter(Boolean).join(' · ');
    var mini = r.img
      ? '<img src="' + esc(r.img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">'
      : '';
    var accion = r.video
      ? '<button type="button" class="gr-ver" data-i="' + i + '">Ver reel aquí</button>'
      : '<a class="gr-ver" href="' + esc(r.url) + '" target="_blank" rel="noopener">Abrir portafolio ↗</a>';
    var fuente = r.video
      ? '<a class="gr-fuente" href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.fuente) + ' ↗</a>'
      : '';
    var extra = r.extra ? '<a class="gr-fuente" href="' + esc(r.extra.url) + '" target="_blank" rel="noopener">' + esc(r.extra.txt) + ' ↗</a>' : '';
    return '<article class="gr-card">' +
      '<div class="gr-mini' + (r.img ? '' : ' vacia') + '" data-ini="' + esc(iniciales(r)) + '"' + (r.video ? ' data-video' : '') + '>' + mini +
        '<span class="gr-nivel">' + esc(r.nivel) + '</span></div>' +
      '<div class="gr-cuerpo">' +
        '<h4>' + esc(r.nombre) + '</h4>' +
        '<p class="gr-rol">' + esc(roles) + '</p>' +
        '<p class="gr-meta">' + esc(meta) + '</p>' +
        '<p class="gr-obs">' + esc(r.obs) + '</p>' +
        '<div class="gr-acc">' + accion + fuente + extra + '</div>' +
      '</div></article>';
  }

  function pintar() {
    var lista = REFERENCIAS.map(function (r, i) { return [r, i]; })
      .filter(function (x) { return !filtro || x[0].disc.indexOf(filtro) !== -1; });
    $('gr-lista').innerHTML = lista.map(function (x) { return tarjeta(x[0], x[1]); }).join('');
    $('gr-cuenta').textContent = lista.length + (lista.length === 1 ? ' referencia' : ' referencias') + (filtro ? ' en ' + nombreDisc.get(filtro) : '');
    Array.prototype.forEach.call($('gr-lista').querySelectorAll('.gr-mini img'), function (img) {
      img.addEventListener('error', function () { img.parentNode.classList.add('vacia'); img.remove(); }, { once: true });
    });
  }

  function pintarFiltros() {
    var cuenta = function (d) { return REFERENCIAS.filter(function (r) { return r.disc.indexOf(d) !== -1; }).length; };
    $('gr-filtros').innerHTML = '<button type="button" data-d="" aria-pressed="' + (!filtro) + '">Todas<em>' + REFERENCIAS.length + '</em></button>' +
      DISCIPLINAS.map(function (d) {
        return '<button type="button" data-d="' + d[0] + '" aria-pressed="' + (filtro === d[0]) + '">' + esc(d[1]) + '<em>' + cuenta(d[0]) + '</em></button>';
      }).join('');
  }

  function abrir(i) {
    var r = REFERENCIAS[i]; if (!r || !r.video) return;
    var src = r.video.p === 'vimeo'
      ? 'https://player.vimeo.com/video/' + encodeURIComponent(r.video.id) + '?dnt=1&autoplay=1'
      : 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(r.video.id) + '?autoplay=1&rel=0';
    var d = $('gr-visor');
    ultimoFoco = document.activeElement;
    $('gr-v-marco').innerHTML = '<iframe src="' + src + '" title="' + esc('Reel de ' + r.nombre) + '" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    $('gr-v-nombre').textContent = r.nombre;
    $('gr-v-meta').textContent = [r.disc.map(function (x) { return nombreDisc.get(x); }).join(' · '), r.nivel, r.escuela].join(' · ');
    $('gr-v-obs').textContent = r.obs;
    var enl = $('gr-v-enlaces');
    var vurl = r.video.p === 'vimeo' ? 'https://vimeo.com/' + r.video.id : 'https://www.youtube.com/watch?v=' + r.video.id;
    enl.innerHTML = '<a href="' + esc(vurl) + '" target="_blank" rel="noopener">Abrir en ' + (r.video.p === 'vimeo' ? 'Vimeo' : 'YouTube') + ' ↗</a>' +
      (r.url !== vurl ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.fuente) + ' ↗</a>' : '') +
      (r.extra ? '<a href="' + esc(r.extra.url) + '" target="_blank" rel="noopener">' + esc(r.extra.txt) + ' ↗</a>' : '');
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    $('gr-v-cerrar').focus();
  }

  function cerrar() {
    var d = $('gr-visor');
    $('gr-v-marco').innerHTML = '';
    if (d.open) { if (d.close) d.close(); else d.removeAttribute('open'); }
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  }

  function iniciar() {
    if (!$('gr-lista')) return;
    pintarFiltros(); pintar();
    $('gr-filtros').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      filtro = b.getAttribute('data-d') || '';
      pintarFiltros(); pintar();
    });
    $('gr-lista').addEventListener('click', function (e) {
      var b = e.target.closest('button.gr-ver'); if (b) abrir(+b.getAttribute('data-i'));
    });
    $('gr-v-cerrar').addEventListener('click', cerrar);
    var d = $('gr-visor');
    d.addEventListener('close', function () { $('gr-v-marco').innerHTML = ''; });
    d.addEventListener('cancel', function (e) { e.preventDefault(); cerrar(); });
    d.addEventListener('click', function (e) { if (e.target === d) cerrar(); });
  }

  global.LAEDGaleriaReels = { referencias: REFERENCIAS, disciplinas: DISCIPLINAS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window);
