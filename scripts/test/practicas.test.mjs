/* Pruebas del análisis de prácticas: node --test scripts/test/
   Los textos son fragmentos de publicaciones reales revisadas el 28/12/2026. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tipoPractica, disciplinas, semaforoMX, pago, fechaCierre, requisitos, analizar, jobPosting, textoPlano } from '../practicas-analisis.mjs';

const HOY = '2026-12-28';

test('solo prácticas: un puesto junior no se convierte en práctica', () => {
  assert.equal(tipoPractica('Animation Art Intern - Summer 2027'), 'Internship');
  assert.equal(tipoPractica('Practicante de Animación Digital'), 'Internship');
  assert.equal(tipoPractica('Becario de Diseño y Animación'), 'Internship');
  assert.equal(tipoPractica('VFX Trainee'), 'Trainee');
  assert.equal(tipoPractica('Jr. Motion Designer'), null);
  assert.equal(tipoPractica('Junior 3D Artist (Internship-level pay)'), 'Internship'); // dice práctica en el título
  assert.equal(tipoPractica('Junior Animator'), null);
  assert.equal(tipoPractica('Associate Lighting Artist'), null);
  assert.equal(tipoPractica('Senior Intern Program Manager'), null);
  assert.equal(tipoPractica('3D Artist', 'Intern'), 'Internship');            // la hoja lo marca como práctica
});

test('disciplinas desde el título, en inglés y español', () => {
  assert.deepEqual(disciplinas('Motion Graphics Art Intern - Summer 2027'), ['Motion design']);
  assert.ok(disciplinas('Practicante Editor de Video').includes('Edición de video y postproducción'));
  assert.ok(disciplinas('Concept Art Intern, Teamfight Tactics').includes('Arte conceptual y vis dev'));
  assert.ok(disciplinas('Rendering Technical Art Intern (Lighting)').includes('Iluminación, texturas y look dev'));
  assert.deepEqual(disciplinas('Software Engineering Intern'), []);
  assert.deepEqual(disciplinas('Marketing Intern'), []);
  assert.ok(disciplinas('Summer Intern - 2D Hand-Drawn Animation').includes('Animación 2D'));
});

test('semáforo: permiso de trabajo en EE. UU. → no elegible', () => {
  const t = 'Required Qualifications:\nCandidates must be legally authorized to work in the United States for the duration of the program.\nThis position is not eligible for visa sponsorship.';
  const [mx, nota] = semaforoMX({ texto: t, pais: 'Estados Unidos', modo: 'Remoto internacional' });
  assert.equal(mx, 'r');
  assert.match(nota, /authorized to work in the United States/);
});

test('semáforo: permiso en el país donde vives → ubicación por confirmar', () => {
  const t = 'Eligible to work in the country that you reside in during this remote program\nExperience working with Photoshop';
  assert.equal(semaforoMX({ texto: t, pais: 'Estados Unidos', modo: 'Remoto internacional' })[0], 'y');
});

test('semáforo: «reside anywhere in the world» → abierta a México', () => {
  const t = 'You may reside anywhere in the world during the summer. International applicants are welcome.';
  assert.equal(semaforoMX({ texto: t, pais: 'Estados Unidos', modo: 'Remoto internacional' })[0], 'g');
});

test('semáforo: una oficina en Ciudad de México no es elegibilidad', () => {
  const t = 'Our offices: Los Angeles, Dublin, Mexico City.\nThis is a remote internship.';
  assert.equal(semaforoMX({ texto: t, pais: 'Estados Unidos', modo: 'Remoto internacional' })[0], 'y');
});

test('semáforo: práctica en México → abierta', () => {
  assert.equal(semaforoMX({ texto: '', pais: 'México', modo: 'Presencial (México)' })[0], 'g');
  assert.equal(semaforoMX({ texto: '', pais: 'No especificado', ciudad: 'Querétaro, Qro.', modo: 'Presencial (México)' })[0], 'g');
});

test('semáforo: presencial en el extranjero sin visa → no elegible; sin datos → por confirmar', () => {
  assert.equal(semaforoMX({ texto: 'We do not sponsor visas for this position.', pais: 'Estados Unidos', modo: 'Presencial (extranjero)' })[0], 'r');
  assert.equal(semaforoMX({ texto: 'Great internship in our Paris studio.', pais: 'Francia', modo: 'Presencial (extranjero)' })[0], 'y');
});

test('semáforo: schema.org applicantLocationRequirements', () => {
  assert.equal(semaforoMX({ ld: { applicantLocationRequirements: [{ '@type': 'Country', name: 'Mexico' }] }, pais: 'Estados Unidos', modo: 'Remoto internacional' })[0], 'g');
  assert.equal(semaforoMX({ ld: { applicantLocationRequirements: [{ '@type': 'Country', name: 'United States' }] }, pais: 'Estados Unidos', modo: 'Remoto internacional' })[0], 'r');
});

test('pago: hora en USD, mensual en MXN, no pagada, sin dato', () => {
  assert.equal(pago('(Remote Only) The hourly rate for this internship is USD $40.34', null, 'Estados Unidos'), 'Pagada · USD 40.34 por hora');
  assert.equal(pago('Sueldo: A partir de $4,000.00 al mes', null, 'México'), 'Pagada · MXN 4000.00 al mes');
  assert.equal(pago('Compensación: $5,000 por mes', null, 'México'), 'Pagada · MXN 5000 al mes');
  assert.equal(pago('This internship is unpaid. Eligible for academic credit.', null, 'Estados Unidos'), 'No pagada');
  assert.equal(pago('Riot Internships are paid, and interns can also participate in our 401(k) plan.', null, 'Estados Unidos'), 'Pagada (monto no indicado)');
  assert.equal(pago('Work on real projects with our team.', null, 'Francia'), 'No especificado');
  assert.equal(pago('', { baseSalary: { currency: 'USD', value: { minValue: 25, maxValue: 30, unitText: 'HOUR' } } }), 'Pagada · USD 25–30 por hora');
});

test('fecha de cierre', () => {
  assert.equal(fechaCierre('Applications close Monday, January 4th, 2027 at 11:59pm PT', null, HOY), '2027-01-04');
  assert.equal(fechaCierre('Deadline: Wednesday, Feb 25, 2026 at 5pm PST', null, HOY), '2026-02-25');
  assert.equal(fechaCierre('Fecha límite: 15 de enero de 2027', null, HOY), '2027-01-15');
  assert.equal(fechaCierre('Nada', { validThrough: '2027-02-01T00:00:00Z' }, HOY), '2027-02-01');
  assert.equal(fechaCierre('Sin fecha', null, HOY), null);
});

test('requisitos: estudios, disponibilidad, idioma, software y portafolio', () => {
  const t = 'Currently enrolled in a college, university or non degree program\nGraduating in the 2028 calendar year\nAvailable to work full-time hours for the 12 week internship duration\nExperience working with Photoshop or other painting tools\nStrong written and verbal communication in English\nPlease include a link to your portfolio (ArtStation).';
  const r = requisitos(t, 'Illustration Art Intern - Summer 2027');
  assert.ok(r.estudios.includes('Egreso esperado en 2028'));
  assert.ok(r.estudios.includes('Inscrito en la universidad durante la práctica'));
  assert.ok(r.disponibilidad.includes('12 semanas'));
  assert.ok(r.disponibilidad.includes('Tiempo completo'));
  assert.ok(r.disponibilidad.includes('Verano 2027'));
  assert.deepEqual(r.idioma, ['Inglés']);
  assert.deepEqual(r.software, ['Photoshop']);
  assert.equal(r.portafolio, true);
  const es = requisitos('Ser estudiante de los últimos semestres de Animación Digital. Indispensable: Adobe After Effects, Photoshop e Illustrator. Deseable: Blender. Medio tiempo.');
  assert.ok(es.estudios.includes('Últimos semestres de la carrera'));
  assert.deepEqual(es.software, ['Blender', 'Photoshop', 'Illustrator', 'After Effects']);
  assert.ok(es.disponibilidad.includes('Medio tiempo'));
  assert.equal(es.portafolio, null);
});

test('analizar: página con JSON-LD JobPosting', () => {
  const html = `<html><head><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'JobPosting', title: 'Animation Intern', datePosted: '2026-12-10', validThrough: '2027-01-20', jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: [{ '@type': 'Country', name: 'Mexico' }, { '@type': 'Country', name: 'Colombia' }], description: '<p>Paid internship, 20 hours per week. Toon Boom Harmony required. Send your demo reel.</p>' })}</script></head><body><h1>Animation Intern</h1></body></html>`;
  const a = analizar({ html, titulo: 'Animation Intern', pais: 'Canadá', modo: 'Presencial (extranjero)', hoyISO: HOY });
  assert.equal(a.mx, 'g');
  assert.equal(a.modo, 'Remoto internacional');
  assert.equal(a.cierre, '2027-01-20');
  assert.equal(a.pub, '2026-12-10');
  assert.equal(a.pago, 'Pagada (monto no indicado)');
  assert.ok(a.req.disponibilidad.includes('20 h por semana'));
  assert.deepEqual(a.req.software, ['Toon Boom Harmony']);
  assert.equal(a.req.portafolio, true);
});

test('texto plano: quita scripts y decodifica entidades', () => {
  assert.equal(textoPlano('<p>Pr&aacute;cticas&nbsp;<b>2027</b></p><script>alert(1)</script>'), 'Prácticas 2027');
  assert.equal(jobPosting('<script type="application/ld+json">{malo</script>'), null);
});

/* ── Criterios obligatorios (28/12/2026): Elegible / Por confirmar / No elegible ── */
import { clasificar, aceptaEstudiantes, exigeTitulo, experienciaAnios, horario } from '../practicas-analisis.mjs';

test('criterio: acepta estudiantes inscritos (evidencia escrita)', () => {
  assert.ok(aceptaEstudiantes('Currently enrolled in a college, university or non degree program'));
  assert.ok(aceptaEstudiantes('Ser estudiante de los últimos semestres de Animación Digital'));
  assert.ok(aceptaEstudiantes('Must be pursuing a BFA in Animation'));
  assert.equal(aceptaEstudiantes('We are looking for a passionate 3D artist to join our team.'), null);
});

test('criterio: exige título o ser egresado', () => {
  assert.ok(exigeTitulo("Bachelor's degree required in Animation or related field."));
  assert.ok(exigeTitulo('This program is open only to recent graduates.'));
  assert.ok(exigeTitulo('Licenciatura en Animación titulado.'));
  assert.equal(exigeTitulo('Pursuing a degree in Animation, graduating in 2028.'), null);
});

test('criterio: experiencia exigida y horario', () => {
  assert.deepEqual(experienciaAnios('Minimum 3 years of professional experience in VFX'), { anios: 3, deseable: false, texto: 'Minimum 3 years of professional experience' });
  assert.equal(experienciaAnios('1 year of experience preferred').deseable, true);
  assert.equal(experienciaAnios('No experience required'), null);
  assert.match(horario('Horario de lunes a viernes de 9 a 14 h.'), /lunes a viernes/);
});

test('clasificar: un internship en EE. UU. que exige permiso de trabajo es NO ELEGIBLE', () => {
  const t = 'Currently enrolled in a college. Candidates must be legally authorized to work in the United States for the duration of the program.';
  const [mx, mxn] = semaforoMX({ texto: t, pais: 'Estados Unidos', modo: 'Remoto internacional' });
  const c = clasificar({ mx, mxn, texto: t, leida: true, hoyISO: HOY });
  assert.equal(c.estado, 'no_elegible');
});

test('clasificar: «Intern» para egresados (sin aceptar estudiantes) es NO ELEGIBLE', () => {
  const t = "Animation Intern. Bachelor's degree required. Open to candidates worldwide, remote.";
  const c = clasificar({ mx: 'g', mxn: 'Acepta todo el mundo.', texto: t, leida: true, hoyISO: HOY });
  assert.equal(c.estado, 'no_elegible');
  assert.match(c.motivos[0], /título/);
});

test('clasificar: exige 3 años de experiencia → NO ELEGIBLE; cerrada → NO ELEGIBLE; enlace caído → NO ELEGIBLE', () => {
  assert.equal(clasificar({ mx: 'g', texto: 'Students welcome. Minimum 3 years of industry experience.', leida: true, hoyISO: HOY }).estado, 'no_elegible');
  assert.equal(clasificar({ mx: 'g', texto: 'Currently enrolled students.', leida: true, cierre: '2026-12-01', hoyISO: HOY }).estado, 'no_elegible');
  assert.equal(clasificar({ mx: 'g', texto: 'Currently enrolled students.', leida: false, enlace: 'caido', hoyISO: HOY }).estado, 'no_elegible');
});

test('clasificar: ubicación sin aclarar o sin evidencia de estudiantes → POR CONFIRMAR (no se muestra)', () => {
  const t = 'Eligible to work in the country that you reside in during this remote program. Currently enrolled in a university.';
  const [mx, mxn] = semaforoMX({ texto: t, pais: 'Estados Unidos', modo: 'Remoto internacional' });
  assert.equal(clasificar({ mx, mxn, texto: t, leida: true, hoyISO: HOY }).estado, 'por_confirmar');
  assert.equal(clasificar({ mx: 'g', texto: 'Join our remote team from anywhere in the world.', leida: true, hoyISO: HOY }).estado, 'por_confirmar');
  assert.equal(clasificar({ mx: 'g', texto: 'Currently enrolled students, remote from anywhere.', leida: false, hoyISO: HOY }).estado, 'por_confirmar', 'sin abrir la publicación no se confirma vigencia');
});

test('clasificar: práctica remota que acepta México y estudiantes → ELEGIBLE', () => {
  const t = 'Remote internship open to students in Latin America, including Mexico. Must be currently enrolled in a university. 20 hours per week.';
  const [mx, mxn] = semaforoMX({ texto: t, pais: 'Canadá', modo: 'Remoto internacional' });
  const c = clasificar({ mx, mxn, texto: t, leida: true, hoyISO: HOY });
  assert.equal(c.estado, 'elegible');
});

test('clasificar: práctica en México verificada por LAED con estudiantes → ELEGIBLE', () => {
  const c = clasificar({ mx: 'g', mxn: 'Práctica en México.', texto: 'Practicante de Animación Digital', verificada: true, estudiantes: true, hoyISO: HOY });
  assert.equal(c.estado, 'elegible');
});

test('clasificar: presencial en el extranjero sin aceptar México → NO ELEGIBLE; presencial que acepta México → sigue el resto', () => {
  const c = clasificar({ mx: 'y', mxn: '', texto: 'Currently enrolled students. Studio in Paris.', leida: true, hoyISO: HOY, modo: 'Presencial (extranjero)', pais: 'Francia' });
  assert.equal(c.estado, 'no_elegible');
  assert.match(c.motivos[0], /presencial en Francia/);
  assert.equal(clasificar({ mx: 'g', mxn: 'Acepta México.', texto: 'Currently enrolled students.', leida: true, hoyISO: HOY, modo: 'Presencial (extranjero)', pais: 'Canadá' }).estado, 'elegible');
});

test('casos reales auditados el 28/12/2026', () => {
  // Crystal Dynamics: «Intern» para egresados 2026 que viven en ciertos estados de EE. UU.
  const cd = 'Crystal Dynamics is now accepting applications for a remote spring internship, open to candidates across most U.S. states.\nGraduated from a college or university program in 2026 (Spring, Summer, Fall, or Winter).\nThis is a remote internship for candidates living in eligible US states.';
  const [mx, mxn] = semaforoMX({ texto: cd, pais: 'Estados Unidos', modo: 'Remoto internacional' });
  assert.equal(mx, 'r');
  assert.ok(exigeTitulo(cd));
  assert.equal(clasificar({ mx, mxn, texto: cd, leida: true, hoyISO: HOY }).estado, 'no_elegible');
  // «worldwide» hablando de jugadores no es aceptar candidatos de todo el mundo.
  assert.equal(semaforoMX({ texto: 'Our games are played by millions of players worldwide. Join our team in Bangalore.', pais: 'India', modo: 'Presencial (extranjero)' })[0], 'y');
  // Riot: «(Remote Only)» en la publicación → remota aunque la fuente diga una ciudad.
  const riot = analizar({ texto: '(Remote Only) The hourly rate for this internship is USD $40.34\nEligible to work in the country that you reside in during this remote program\nCurrently enrolled in a college, university or non degree program', titulo: 'Illustration Art Intern', pais: 'Estados Unidos', modo: 'Presencial (extranjero)', hoyISO: HOY });
  assert.equal(riot.modo, 'Remoto internacional');
  assert.equal(clasificar({ mx: riot.mx, mxn: riot.mxn, texto: riot.texto, leida: true, hoyISO: HOY, modo: riot.modo, pais: 'Estados Unidos' }).estado, 'por_confirmar');
  // Haber terminado la preparatoria no es exigir título.
  assert.equal(exigeTitulo('Must have graduated high school.'), null);
});
