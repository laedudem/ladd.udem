/* Comunidad LAED · Ruta de festivales · datos (29/12/2026)
   Tomados sin cambios del proyecto original laedudem/festivales_LAED (index.html):
   - festivales: los 72 del calendario «Encuentra tu próximo festival».
     Campos: id, n (nombre), co (país), ci (ciudad), cat, tags, lv (nivel S/A/B/C),
     status (open = convocatoria abierta, check = revisar convocatoria), dl (deadline), month (0 = variable),
     fee, st (acepta estudiantes), url, note.
   - checks: los 30 puntos de verificación del checklist del cortometraje.
   - urgentes: los «festivales clave» que el original destaca arriba del calendario.
   Las fechas y costos son de la edición 2025–2026: la página pide confirmarlos en cada convocatoria oficial. */
window.LAEDFestivalesDatos = {
"festivales": [
{
"id": 1,
"n": "Annecy IAFF",
"co": "🇫🇷 Francia",
"ci": "Annecy",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Experimental"
],
"lv": "S",
"status": "check",
"dl": "31 ene",
"month": 6,
"fee": "€25-35",
"st": true,
"url": "https://www.annecyfestival.com/en/take-part/submit-film",
"note": "El festival de animación más importante del mundo. Categoría student. Premiere mundial recomendada."
},
{
"id": 2,
"n": "Animafest Zagreb",
"co": "🇭🇷 Croacia",
"ci": "Zagreb",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Experimental"
],
"lv": "S",
"status": "check",
"dl": "variable",
"month": 6,
"fee": "€20-30",
"st": true,
"url": "https://www.animafest.hr/en/2026/take_part/submissions_2026",
"note": "Uno de los 4 grandes mundiales. Sección expanded animation para trabajo experimental."
},
{
"id": 3,
"n": "OIAF Ottawa",
"co": "🇨🇦 Canadá",
"ci": "Ottawa",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Experimental"
],
"lv": "S",
"status": "check",
"dl": "feb-mar",
"month": 9,
"fee": "$25 CAD",
"st": true,
"url": "https://animationfestival.ca",
"note": "Ottawa Int'l Animation Festival. Sección student muy activa. Tiene industria y mercado."
},
{
"id": 4,
"n": "Hiroshima Animation Season",
"co": "🇯🇵 Japón",
"ci": "Hiroshima",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Experimental"
],
"lv": "S",
"status": "check",
"dl": "variable",
"month": 8,
"fee": "¥3000",
"st": false,
"url": "https://hiroanim.org",
"note": "Festival bianual. Uno de los más respetados en Asia. Fuerte en animación experimental."
},
{
"id": 5,
"n": "Stuttgart ITFS",
"co": "🇩🇪 Alemania",
"ci": "Stuttgart",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Experimental"
],
"lv": "A",
"status": "check",
"dl": "nov-dic",
"month": 4,
"fee": "€20",
"st": true,
"url": "https://itfs.de",
"note": "International Trickfilm Festival Stuttgart. Sección estudiantil con premios en efectivo."
},
{
"id": 6,
"n": "Fantoche",
"co": "🇨🇭 Suiza",
"ci": "Baden",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Experimental"
],
"lv": "A",
"status": "check",
"dl": "variable",
"month": 9,
"fee": "CHF25",
"st": true,
"url": "https://fantoche.ch",
"note": "Festival suizo de referencia. Alta calidad de selección. Fee waiver disponible."
},
{
"id": 7,
"n": "GLAS Animation Festival",
"co": "🇺🇸 EUA",
"ci": "Oakland CA",
"cat": "Animación",
"tags": [
"Experimental",
"2D"
],
"lv": "A",
"status": "check",
"dl": "variable",
"month": 3,
"fee": "$15-25",
"st": true,
"url": "https://glasanimation.com",
"note": "Fuerte en animación experimental e independiente. Muy abierto a trabajo de autor."
},
{
"id": 8,
"n": "Animest Bucharest",
"co": "🇷🇴 Rumania",
"ci": "Bucharest",
"cat": "Animación",
"tags": [
"2D",
"3D"
],
"lv": "B",
"status": "check",
"dl": "jun-jul",
"month": 10,
"fee": "€15",
"st": true,
"url": "https://animest.ro",
"note": "Importante festival europeo en crecimiento. Buena tasa de selección."
},
{
"id": 9,
"n": "Anifilm",
"co": "🇨🇿 Chequia",
"ci": "Třeboň",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Experimental"
],
"lv": "B",
"status": "check",
"dl": "ene-feb",
"month": 5,
"fee": "€15",
"st": true,
"url": "https://anifilm.cz",
"note": "Festival checo consolidado. Sección estudiantil activa."
},
{
"id": 10,
"n": "Anima Mundi",
"co": "🇧🇷 Brasil",
"ci": "Río / São Paulo",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Latinoamérica"
],
"lv": "A",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "gratis",
"st": true,
"url": "https://animamundi.com.br",
"note": "El festival de animación más importante de Brasil y LATAM. Gratuito para estudiantes."
},
{
"id": 11,
"n": "SIGGRAPH Computer Animation",
"co": "🇺🇸 EUA",
"ci": "Variable",
"cat": "Arte Digital",
"tags": [
"3D",
"Arte Digital"
],
"lv": "S",
"status": "check",
"dl": "ene-feb",
"month": 8,
"fee": "variable",
"st": false,
"url": "https://s2025.siggraph.org",
"note": "Referente mundial para CGI, VFX y realtime. Indispensable para 3D técnico."
},
{
"id": 12,
"n": "Student Academy Awards (AMPAS)",
"co": "🇺🇸 EUA",
"ci": "Los Angeles",
"cat": "Estudiantil",
"tags": [
"Estudiantil",
"2D",
"3D"
],
"lv": "S",
"status": "open",
"dl": "variable",
"month": 10,
"fee": "gratis",
"st": true,
"url": "https://www.oscars.org/student-academy-awards",
"note": "COMPLETAMENTE GRATUITO. Sin excusa para no inscribir. Categoría animación. Los Student Oscars."
},
{
"id": 13,
"n": "FMX Festival",
"co": "🇩🇪 Alemania",
"ci": "Stuttgart",
"cat": "Estudiantil",
"tags": [
"3D",
"Arte Digital",
"Estudiantil"
],
"lv": "A",
"status": "check",
"dl": "ene",
"month": 5,
"fee": "variable",
"st": true,
"url": "https://fmx.de",
"note": "Conferencia de VFX, animación y juegos. Sección student talentosa. Industria técnica."
},
{
"id": 14,
"n": "Pixelatl",
"co": "🇲🇽 México",
"ci": "Guadalajara",
"cat": "Animación",
"tags": [
"Estudiantil",
"Latinoamérica",
"2D",
"3D"
],
"lv": "A",
"status": "open",
"dl": "variable",
"month": 10,
"fee": "$15-25",
"st": true,
"url": "https://pixelatl.com",
"note": "Festival de animación más importante de México. Industria, pitches, reclutamiento. PRIORIDAD LAED."
},
{
"id": 15,
"n": "Shorts México",
"co": "🇲🇽 México",
"ci": "CDMX",
"cat": "Cine",
"tags": [
"2D",
"3D",
"México"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 7,
"fee": "$10-20",
"st": true,
"url": "https://shortsmexico.com",
"note": "Festival de cortometrajes más importante de México. Categoría animación activa."
},
{
"id": 16,
"n": "FICM Morelia",
"co": "🇲🇽 México",
"ci": "Morelia",
"cat": "Cine",
"tags": [
"2D",
"3D",
"México"
],
"lv": "A",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "$10-20",
"st": false,
"url": "https://imcine.gob.mx/nota.php?id=272",
"note": "Festival Internacional de Cine de Morelia. Sección animación con buena visibilidad."
},
{
"id": 17,
"n": "CutOut Fest",
"co": "🇲🇽 México",
"ci": "Querétaro",
"cat": "Animación",
"tags": [
"2D",
"Arte Digital",
"México"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 9,
"fee": "gratis",
"st": true,
"url": "https://cutoutfest.com",
"note": "Festival de diseño y animación de Querétaro. Gratis. Excelente para motion design y 2D."
},
{
"id": 18,
"n": "FICMA",
"co": "🇲🇽 México",
"ci": "CDMX",
"cat": "Cine",
"tags": [
"México",
"Experimental"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 11,
"fee": "variable",
"st": false,
"url": "https://ficmafest.org/",
"note": "Festival de cine de CDMX. Sección animación activa. Comunidad de cine independiente."
},
{
"id": 19,
"n": "FICCUNAM",
"co": "🇲🇽 México",
"ci": "CDMX",
"cat": "Cine",
"tags": [
"Estudiantil",
"México",
"2D",
"3D"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "gratis",
"st": true,
"url": "https://ficcunam.unam.mx",
"note": "Festival universitario de la UNAM. Ideal para primeras selecciones. Gratis y bien valorado."
},
{
"id": 20,
"n": "Animasivo",
"co": "🇲🇽 México",
"ci": "CDMX",
"cat": "Animación",
"tags": [
"Experimental",
"Arte Digital",
"México"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 6,
"fee": "gratis",
"st": true,
"url": "",
"note": "Festival de videoarte y animación experimental. Ideal para proyectos no narrativos."
},
{
"id": 21,
"n": "Festival Icónica",
"co": "🇲🇽 México",
"ci": "Monterrey NL",
"cat": "Estudiantil",
"tags": [
"Estudiantil",
"México",
"2D",
"3D"
],
"lv": "C",
"status": "open",
"dl": "variable",
"month": 11,
"fee": "gratis",
"st": true,
"url": "",
"note": "Festival local de Monterrey. Ideal como primera selección. Comunidad local LAED UDEM."
},
{
"id": 22,
"n": "Quirino Awards",
"co": "🌎 Iberoamérica",
"ci": "Variable",
"cat": "Animación",
"tags": [
"Latinoamérica",
"2D",
"3D"
],
"lv": "A",
"status": "check",
"dl": "ene-feb",
"month": 4,
"fee": "€15",
"st": false,
"url": "https://quirino.net",
"note": "Los premios de la animación iberoamericana. Equivalente al Oscar de la animación LATAM."
},
{
"id": 23,
"n": "Chilemonos",
"co": "🇨🇱 Chile",
"ci": "Santiago",
"cat": "Animación",
"tags": [
"Latinoamérica",
"2D",
"3D",
"Estudiantil"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 11,
"fee": "gratis",
"st": true,
"url": "https://chilemonos.cl",
"note": "Festival de animación de Chile. Gratis. Comunidad latinoamericana. Categoría estudiantil."
},
{
"id": 24,
"n": "BAFICI",
"co": "🇦🇷 Argentina",
"ci": "Buenos Aires",
"cat": "Cine",
"tags": [
"Latinoamérica",
"Experimental"
],
"lv": "A",
"status": "check",
"dl": "variable",
"month": 4,
"fee": "$15-25",
"st": false,
"url": "https://bafici.gob.ar",
"note": "Buenos Aires Festival Internacional de Cine Independiente. Sección animación artística."
},
{
"id": 25,
"n": "SANFIC",
"co": "🇨🇱 Chile",
"ci": "Santiago",
"cat": "Cine",
"tags": [
"Latinoamérica",
"Estudiantil"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 8,
"fee": "$10-20",
"st": false,
"url": "https://sanfic.com",
"note": "Santiago Festival Internacional de Cine. Buena visibilidad en cono sur."
},
{
"id": 26,
"n": "animaCor",
"co": "🇨🇴 Colombia",
"ci": "Cali",
"cat": "Animación",
"tags": [
"Latinoamérica",
"Estudiantil",
"2D"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "gratis",
"st": true,
"url": "",
"note": "Festival de animación colombiano. Muy activo en red latinoamericana. Gratis para estudiantes."
},
{
"id": 27,
"n": "LALIFF",
"co": "🇺🇸 EUA",
"ci": "Los Angeles",
"cat": "Cine",
"tags": [
"Latinoamérica"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "variable",
"st": false,
"url": "https://laliff.org",
"note": "Latin American Int'l Film Festival en Los Angeles. Visibilidad para cine latinoamericano."
},
{
"id": 28,
"n": "Anima Madrid",
"co": "🇪🇸 España",
"ci": "Madrid",
"cat": "Animación",
"tags": [
"Latinoamérica",
"2D",
"3D"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 4,
"fee": "€15-20",
"st": true,
"url": "https://animamadrid.com",
"note": "Festival de animación de Madrid. Puerta de entrada al mercado español y europeo."
},
{
"id": 29,
"n": "Sundance Film Festival",
"co": "🇺🇸 EUA",
"ci": "Park City UT",
"cat": "Cine",
"tags": [
"Experimental"
],
"lv": "S",
"status": "check",
"dl": "ago-sep",
"month": 1,
"fee": "$60-85",
"st": false,
"url": "https://www.sundance.org",
"note": "Festival de cine independiente más importante de EUA. Animación en sección shorts."
},
{
"id": 30,
"n": "Berlinale Shorts",
"co": "🇩🇪 Alemania",
"ci": "Berlín",
"cat": "Cine",
"tags": [
"Experimental"
],
"lv": "S",
"status": "check",
"dl": "oct-nov",
"month": 2,
"fee": "gratis",
"st": false,
"url": "https://www.berlinale.de",
"note": "Berlinale Short Film Competition. Uno de los más selectivos. Gratuito para inscribir."
},
{
"id": 31,
"n": "Edinburgh International FF",
"co": "🇬🇧 UK",
"ci": "Edinburgh",
"cat": "Cine",
"tags": [
"Experimental"
],
"lv": "A",
"status": "check",
"dl": "variable",
"month": 8,
"fee": "£10-20",
"st": true,
"url": "https://edfilmfest.org.uk",
"note": "Festival más antiguo del mundo. Activo en animación experimental. Categoría student."
},
{
"id": 32,
"n": "Ars Electronica Festival",
"co": "🇦🇹 Austria",
"ci": "Linz",
"cat": "Arte Digital",
"tags": [
"Arte Digital",
"Experimental"
],
"lv": "A",
"status": "check",
"dl": "variable",
"month": 9,
"fee": "variable",
"st": true,
"url": "https://ars.electronica.art",
"note": "El festival de arte y tecnología más importante del mundo. Prix Ars Electronica."
},
{
"id": 33,
"n": "Transmediale",
"co": "🇩🇪 Alemania",
"ci": "Berlín",
"cat": "Arte Digital",
"tags": [
"Arte Digital",
"Experimental"
],
"lv": "A",
"status": "check",
"dl": "variable",
"month": 2,
"fee": "variable",
"st": false,
"url": "https://transmediale.de",
"note": "Festival de cultura digital y arte de medios. Ideal para animación experimental."
},
{
"id": 34,
"n": "MUTEK México",
"co": "🇲🇽 México",
"ci": "CDMX",
"cat": "Arte Digital",
"tags": [
"Arte Digital",
"Experimental",
"México"
],
"lv": "B",
"status": "open",
"dl": "variable",
"month": 8,
"fee": "variable",
"st": false,
"url": "https://mx.mutek.org",
"note": "Festival de música electrónica y arte digital. VJ sets, instalaciones y proyectos audiovisuales."
},
{
"id": 35,
"n": "FILE Festival Brasil",
"co": "🇧🇷 Brasil",
"ci": "São Paulo",
"cat": "Arte Digital",
"tags": [
"Arte Digital",
"Experimental",
"Latinoamérica"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 7,
"fee": "gratis",
"st": true,
"url": "https://file.org.br",
"note": "Electronic Language International Festival. Arte digital, interactivo y experimental."
},
{
"id": 36,
"n": "IndieCade",
"co": "🇺🇸 EUA",
"ci": "Los Angeles",
"cat": "Videojuegos",
"tags": [
"Videojuegos",
"Arte Digital"
],
"lv": "A",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "$95-125",
"st": false,
"url": "https://indiecade.com",
"note": "El festival de videojuegos independientes más importante. Para game art y diseño de juegos."
},
{
"id": 37,
"n": "A MAZE. Berlin",
"co": "🇩🇪 Alemania",
"ci": "Berlín",
"cat": "Videojuegos",
"tags": [
"Videojuegos",
"Arte Digital"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 5,
"fee": "€15-30",
"st": true,
"url": "https://amaze-berlin.de",
"note": "Festival de juegos independientes y arte interactivo. Abierto a game art experimental."
},
{
"id": 38,
"n": "Festival of Animation Berlin",
"co": "🇩🇪 Alemania",
"ci": "Berlín",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Experimental"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 8,
"fee": "gratis",
"st": true,
"url": "https://www.zippyframes.com/festivals/next-festivals/festival-of-animation-berlin",
"note": "Festival de animación de Berlín. Gratuito. Accesible para primeras inscripciones internacionales."
},
{
"id": 39,
"n": "Anima Latina Festival",
"co": "🇦🇷 Argentina",
"ci": "Buenos Aires",
"cat": "Animación",
"tags": [
"Latinoamérica",
"2D",
"3D"
],
"lv": "C",
"status": "check",
"dl": "variable",
"month": 5,
"fee": "gratis",
"st": true,
"url": "https://filmfreeway.com/animalatinafestival",
"note": "Festival de animación latinoamericana. Gratuito. Buena visibilidad regional."
},
{
"id": 40,
"n": "Imaginaria",
"co": "🇮🇹 Italia",
"ci": "Conversano",
"cat": "Animación",
"tags": [
"2D",
"3D"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 7,
"fee": "gratis",
"st": true,
"url": "https://filmfreeway.com/Imaginaria",
"note": "Festival italiano de animación. Gratuito. Plataforma para visibilidad en Europa mediterránea."
},
{
"id": 41,
"n": "AniMaji",
"co": "🇺🇸 EUA",
"ci": "New York",
"cat": "Animación",
"tags": [
"3D"
],
"lv": "C",
"status": "check",
"dl": "variable",
"month": 6,
"fee": "$8",
"st": true,
"url": "https://filmfreeway.com/AniMaji",
"note": "Festival de NY especializado en animación 3D. Fee muy accesible. Primeras inscripciones EUA."
},
{
"id": 42,
"n": "AIMAFF",
"co": "🌐 Europa",
"ci": "Online/Variable",
"cat": "Animación",
"tags": [
"2D",
"3D"
],
"lv": "C",
"status": "check",
"dl": "variable",
"month": 0,
"fee": "gratis",
"st": true,
"url": "https://www.aimaff.eu/",
"note": "Festival europeo de animación. Competencia online. Accesible y válido como crédito."
},
{
"id": 43,
"n": "Annie Awards",
"co": "🇺🇸 EUA",
"ci": "Los Angeles",
"cat": "Animación",
"tags": [
"2D",
"3D"
],
"lv": "S",
"status": "check",
"dl": "oct-nov",
"month": 2,
"fee": "variable",
"st": false,
"url": "https://annieawards.org",
"note": "Los premios más importantes de la industria de animación. Categorías estudiantiles."
},
{
"id": 44,
"n": "FICUVAQ",
"co": "🇲🇽 México",
"ci": "Morelia",
"cat": "Estudiantil",
"tags": [
"Estudiantil",
"México"
],
"lv": "C",
"status": "check",
"dl": "variable",
"month": 3,
"fee": "$4",
"st": true,
"url": "https://filmfreeway.com/FICUVAQ",
"note": "Festival universitario UVAQ de Morelia. Ideal para primeras participaciones. Fee muy bajo."
},
{
"id": 45,
"n": "Canada Shorts",
"co": "🇨🇦 Canadá",
"ci": "Vancouver",
"cat": "Cine",
"tags": [],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 0,
"fee": "$45-50",
"st": true,
"url": "https://filmfreeway.com/CanadaShorts",
"note": "Festival canadiense de cortometrajes. Plataforma para acceso al mercado de habla inglesa."
},
{
"id": 46,
"n": "Indy Shorts International",
"co": "🇺🇸 EUA",
"ci": "Indianapolis",
"cat": "Cine",
"tags": [],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 7,
"fee": "$36-76",
"st": true,
"url": "https://filmfreeway.com/HeartlandFilmIndyShorts",
"note": "Festival de cortometrajes de Indiana. Bien establecido. Categoría animación activa."
},
{
"id": 47,
"n": "Trasylvania Shorts",
"co": "🇷🇴 Rumania",
"ci": "Cluj-Napoca",
"cat": "Cine",
"tags": [],
"lv": "C",
"status": "open",
"dl": "variable",
"month": 4,
"fee": "€22",
"st": true,
"url": "https://filmfreeway.com/TRANSILVANIASHORTS",
"note": "Festival de cortometrajes de Rumania. Creciente en el circuito europeo."
},
{
"id": 48,
"n": "Reykjavik International FF",
"co": "🇮🇸 Islandia",
"ci": "Reykjavik",
"cat": "Cine",
"tags": [
"Experimental"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "variable",
"st": true,
"url": "https://riff.is",
"note": "Festival de cine de Islandia. Fuerte en animación experimental y arte de vanguardia."
},
{
"id": 49,
"n": "Mecal Barcelona",
"co": "🇪🇸 España",
"ci": "Barcelona",
"cat": "Animación",
"tags": [
"Latinoamérica",
"2D",
"3D"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 3,
"fee": "variable",
"st": true,
"url": "https://mecalbcn.org",
"note": "Festival internacional en Barcelona. Puerta al mercado español."
},
{
"id": 50,
"n": "Muestra de Cine UDEM",
"co": "🇲🇽 México",
"ci": "Monterrey NL",
"cat": "Estudiantil",
"tags": [
"Estudiantil",
"México"
],
"lv": "C",
"status": "open",
"dl": "variable",
"month": 5,
"fee": "gratis",
"st": true,
"url": "",
"note": "Muestra interna UDEM. Primer paso antes de festivales externos. Crédito institucional."
},
{
"id": 51,
"n": "Festival Corto Monterrey",
"co": "🇲🇽 México",
"ci": "Monterrey NL",
"cat": "Estudiantil",
"tags": [
"Estudiantil",
"México"
],
"lv": "C",
"status": "open",
"dl": "variable",
"month": 11,
"fee": "gratis",
"st": true,
"url": "",
"note": "Festival local de Monterrey. Comunidad AED LAED UDEM muy presente."
},
{
"id": 52,
"n": "Shorts NL",
"co": "🇲🇽 México",
"ci": "Nuevo León",
"cat": "Estudiantil",
"tags": [
"Estudiantil",
"México"
],
"lv": "C",
"status": "open",
"dl": "variable",
"month": 9,
"fee": "gratis",
"st": true,
"url": "",
"note": "Festival de cortometrajes de Nuevo León. Gratis. Excelente para alumnos LAED UDEM."
},
{
"id": 53,
"n": "La Muestra UNAM",
"co": "🇲🇽 México",
"ci": "CDMX",
"cat": "Cine",
"tags": [
"Estudiantil",
"México"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 7,
"fee": "gratis",
"st": true,
"url": "https://lamuestra.unam.mx",
"note": "Muestra de Cine de la UNAM. Muy buena para primera visibilidad universitaria nacional."
},
{
"id": 54,
"n": "Distrital CDMX",
"co": "🇲🇽 México",
"ci": "CDMX",
"cat": "Cine",
"tags": [
"México",
"Experimental"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 6,
"fee": "$5-15",
"st": true,
"url": "",
"note": "Festival de Cine de CDMX. Fuerte en cine y animación independiente urbana."
},
{
"id": 55,
"n": "Pixel Art Festival",
"co": "🇲🇽 México",
"ci": "CDMX",
"cat": "Arte Digital",
"tags": [
"Arte Digital",
"México",
"2D"
],
"lv": "C",
"status": "open",
"dl": "variable",
"month": 9,
"fee": "gratis",
"st": true,
"url": "",
"note": "Festival de pixel art y arte digital. Perfecto para proyectos 2D con estética digital."
},
{
"id": 56,
"n": "Ojo de Pescado",
"co": "🇨🇱 Chile",
"ci": "Santiago",
"cat": "Animación",
"tags": [
"Latinoamérica",
"Estudiantil"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 8,
"fee": "gratis",
"st": true,
"url": "",
"note": "Festival infantil y familiar de animación en Chile. Ideal para cortos dirigidos a niños."
},
{
"id": 57,
"n": "Sunderland Shorts",
"co": "🇬🇧 UK",
"ci": "Sunderland",
"cat": "Cine",
"tags": [
"Experimental"
],
"lv": "C",
"status": "check",
"dl": "variable",
"month": 5,
"fee": "gratis",
"st": true,
"url": "https://sunderlandshorts.co.uk/",
"note": "Festival de cortometrajes del NE de Inglaterra. Gratuito. Buena introducción al circuito UK."
},
{
"id": 58,
"n": "Austin Film Festival",
"co": "🇺🇸 EUA",
"ci": "Austin TX",
"cat": "Cine",
"tags": [],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "$60-90",
"st": false,
"url": "https://filmfreeway.com/AustinFilmFestival",
"note": "Festival con fuerte programación de cortometrajes y animación. Buen networking en EUA."
},
{
"id": 59,
"n": "San Francisco Int'l Animation",
"co": "🇺🇸 EUA",
"ci": "San Francisco",
"cat": "Animación",
"tags": [
"2D",
"3D",
"Experimental"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "variable",
"st": true,
"url": "https://sifafilmawards.com/",
"note": "Festival de animación de San Francisco. Presencia de estudios de la Bahía."
},
{
"id": 60,
"n": "Montreal Int'l Animation",
"co": "🇨🇦 Canadá",
"ci": "Montreal",
"cat": "Animación",
"tags": [
"2D",
"3D"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "variable",
"st": true,
"url": "",
"note": "Festival de animación de Montreal. Ciudad francófona. Contacto con animación canadiense."
},
{
"id": 61,
"n": "Annecy Contrechamp",
"co": "🇫🇷 Francia",
"ci": "Annecy",
"cat": "Animación",
"tags": [
"Experimental"
],
"lv": "A",
"status": "check",
"dl": "ene",
"month": 6,
"fee": "€25",
"st": false,
"url": "https://www.annecyfestival.com",
"note": "Sección de Annecy para trabajos más experimentales y de autor."
},
{
"id": 62,
"n": "CRAFT Int'l Animation",
"co": "🇮🇩 Indonesia",
"ci": "Yogyakarta",
"cat": "Animación",
"tags": [
"2D",
"3D"
],
"lv": "C",
"status": "check",
"dl": "variable",
"month": 7,
"fee": "gratis",
"st": true,
"url": "https://filmfreeway.com/CRAFTInternationalAnimationFestival",
"note": "Festival de animación en Indonesia. Gratuito. Acceso a audiencia asiática."
},
{
"id": 63,
"n": "Cannes Indie Short Awards",
"co": "🇫🇷 Francia",
"ci": "Cannes",
"cat": "Cine",
"tags": [],
"lv": "C",
"status": "open",
"dl": "variable",
"month": 6,
"fee": "gratis",
"st": true,
"url": "https://filmfreeway.com/INDIESHORTSAWARDSCANNES",
"note": "Competencia indie paralela a Cannes. Gratuita. No confundir con competencia oficial."
},
{
"id": 64,
"n": "Laboratorio Arte Alameda",
"co": "🇲🇽 México",
"ci": "CDMX",
"cat": "Arte Digital",
"tags": [
"Arte Digital",
"Experimental",
"México"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 0,
"fee": "gratis",
"st": false,
"url": "",
"note": "Espacio de arte digital del INBAL en CDMX. Exhibición de instalaciones y media art."
},
{
"id": 65,
"n": "ArtStation Community Showcase",
"co": "🌐 Online",
"ci": "Online",
"cat": "Arte Digital",
"tags": [
"Arte Digital",
"3D",
"Videojuegos"
],
"lv": "B",
"status": "open",
"dl": "—",
"month": 0,
"fee": "gratis",
"st": true,
"url": "https://artstation.com",
"note": "No es festival pero crucial para 3D/VFX. Subir breakdowns y renders finales."
},
{
"id": 66,
"n": "Vimeo Staff Picks",
"co": "🌐 Online",
"ci": "Online",
"cat": "Arte Digital",
"tags": [
"Arte Digital",
"Experimental",
"2D",
"3D"
],
"lv": "A",
"status": "open",
"dl": "—",
"month": 0,
"fee": "gratis",
"st": true,
"url": "https://vimeo.com/staffpicks",
"note": "Una selección de Vimeo Staff Picks tiene el alcance de un festival B. Subir con calidad óptima."
},
{
"id": 67,
"n": "TIFF (Toronto)",
"co": "🇨🇦 Canadá",
"ci": "Toronto",
"cat": "Cine",
"tags": [
"Experimental"
],
"lv": "S",
"status": "check",
"dl": "variable",
"month": 9,
"fee": "variable",
"st": false,
"url": "https://tiff.net",
"note": "Toronto International Film Festival. Sección cortometrajes activa. Muy difícil de seleccionar."
},
{
"id": 68,
"n": "Marbella Int'l Film Festival",
"co": "🇪🇸 España",
"ci": "Marbella",
"cat": "Cine",
"tags": [
"Latinoamérica"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 10,
"fee": "variable",
"st": true,
"url": "",
"note": "Festival en España con fuerte programación iberoamericana. Buena plataforma en Europa."
},
{
"id": 69,
"n": "A Maze. Berlin",
"co": "🇩🇪 Alemania",
"ci": "Berlín",
"cat": "Videojuegos",
"tags": [
"Videojuegos",
"Arte Digital"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 5,
"fee": "€15-30",
"st": true,
"url": "https://amaze-berlin.de",
"note": "Festival de juegos independientes y arte interactivo en Berlín."
},
{
"id": 70,
"n": "Starling Film Festival",
"co": "🇬🇧 UK",
"ci": "Wallasey",
"cat": "Cine",
"tags": [],
"lv": "C",
"status": "check",
"dl": "variable",
"month": 11,
"fee": "£6-12",
"st": true,
"url": "https://filmfreeway.com/Starling-Film-Festival",
"note": "Festival pequeño del norte de UK. Fee muy bajo. Introducción al circuito UK."
},
{
"id": 71,
"n": "Cannes La Cinef",
"co": "🇫🇷 Francia",
"ci": "Cannes",
"cat": "Estudiantil",
"tags": [
"Estudiantil"
],
"lv": "S",
"status": "check",
"dl": "ene-feb",
"month": 5,
"fee": "gratis",
"st": true,
"url": "https://www.festival-cannes.com",
"note": "Sección estudiantil de Cannes. Solo para films producidos dentro de instituciones educativas."
},
{
"id": 72,
"n": "Mecal Barcelona",
"co": "🇪🇸 España",
"ci": "Barcelona",
"cat": "Animación",
"tags": [
"Latinoamérica",
"2D",
"3D"
],
"lv": "B",
"status": "check",
"dl": "variable",
"month": 3,
"fee": "variable",
"st": true,
"url": "https://mecalbcn.org",
"note": "Festival internacional en Barcelona. Puerta al mercado español."
}
],
"checks": [
{
"id": "c1",
"label": "Versión final exportada y revisada",
"cat": "Archivo"
},
{
"id": "c2",
"label": "Versión de entrega H.264 / H.265 lista",
"cat": "Archivo"
},
{
"id": "c3",
"label": "Archivo master ProRes/DNxHD guardado y respaldado",
"cat": "Archivo"
},
{
"id": "c4",
"label": "Tráiler o teaser (1-2 min)",
"cat": "Archivo"
},
{
"id": "c5",
"label": "Subtítulos en inglés revisados y en formato .SRT",
"cat": "Subtítulos"
},
{
"id": "c6",
"label": "Subtítulos en español (si el corto es en otro idioma)",
"cat": "Subtítulos"
},
{
"id": "c7",
"label": "Tiempos de subtítulos verificados en el archivo final",
"cat": "Subtítulos"
},
{
"id": "c8",
"label": "Stills en alta resolución (min 5, PNG/TIFF, 1920px+)",
"cat": "Imágenes"
},
{
"id": "c9",
"label": "Póster vertical en alta resolución",
"cat": "Imágenes"
},
{
"id": "c10",
"label": "Póster horizontal (si aplica)",
"cat": "Imágenes"
},
{
"id": "c11",
"label": "Logline en español e inglés (máx 30 palabras)",
"cat": "Textos"
},
{
"id": "c12",
"label": "Sinopsis corta (50-100 palabras) en ES e IN",
"cat": "Textos"
},
{
"id": "c13",
"label": "Sinopsis media (100-150 palabras) en ES e IN",
"cat": "Textos"
},
{
"id": "c14",
"label": "Sinopsis larga (150-300 palabras) en ES e IN",
"cat": "Textos"
},
{
"id": "c15",
"label": "Director statement (100-250 palabras)",
"cat": "Textos"
},
{
"id": "c16",
"label": "Bio del director o equipo en ES e IN",
"cat": "Textos"
},
{
"id": "c17",
"label": "Ficha técnica completa (título, duración, año, técnica, país, contacto)",
"cat": "Textos"
},
{
"id": "c18",
"label": "Créditos completos y sin errores",
"cat": "Textos"
},
{
"id": "c19",
"label": "Música con autorización / licencia verificada",
"cat": "Derechos"
},
{
"id": "c20",
"label": "Voces y actuaciones con autorización firmada",
"cat": "Derechos"
},
{
"id": "c21",
"label": "Assets, tipografías y elementos visuales con licencia",
"cat": "Derechos"
},
{
"id": "c22",
"label": "Carta de derechos firmada por todos los integrantes",
"cat": "Derechos"
},
{
"id": "c23",
"label": "Press kit PDF completo (4-8 páginas)",
"cat": "Press Kit"
},
{
"id": "c24",
"label": "Carpeta de prensa organizada y lista para enviar",
"cat": "Press Kit"
},
{
"id": "c25",
"label": "Regla de estreno definida y documentada",
"cat": "Estrategia"
},
{
"id": "c26",
"label": "Spreadsheet / hoja de control de festivales actualizada",
"cat": "Estrategia"
},
{
"id": "c27",
"label": "Alertas de deadlines en calendario",
"cat": "Estrategia"
},
{
"id": "c28",
"label": "Fee waivers solicitados donde aplica",
"cat": "Estrategia"
},
{
"id": "c29",
"label": "Corto NO publicado completo en plataformas públicas aún",
"cat": "Estrategia"
},
{
"id": "c30",
"label": "Registro de resultados y evidencias (laureles, correos, certificados)",
"cat": "Post-ruta"
}
],
"urgentes": [
{
"id": 12,
"cuando": "Gratis · Convocatoria anual"
},
{
"id": 14,
"cuando": "Convocatoria 2026 abierta"
},
{
"id": 1,
"cuando": "Deadline: enero/febrero"
},
{
"id": 22,
"cuando": "Deadline: enero-febrero"
},
{
"id": 61,
"cuando": "La Cinef · Solo estudiantes"
}
]
};
