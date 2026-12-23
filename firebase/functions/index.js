/* ─────────────────────────────────────────────────────────────
   LAED · CLOUD FUNCTION: AVISO POR CORREO DE CADA REGISTRO NUEVO

   Se dispara cuando se crea registros/{matricula}. No se dispara en
   actualizaciones (solo "por cada nuevo registro").

   1. Vuelve a validar el registro en el servidor y calcula señales de
      riesgo (correo desechable, nombre extraño, registros en ráfaga).
   2. Guarda el resultado en el propio registro (campo revision), que
      el navegador no puede escribir porque las reglas no lo permiten.
   3. Encola el aviso en la colección `mail`, que la extensión oficial
      "Trigger Email from Firestore" envía por SMTP.

   El correo de aviso va en TEXTO PLANO y con los enlaces desactivados
   (https → hxxps, "." → "[.]"), para que nadie pueda usar el formulario
   para mandarte un enlace de phishing clicable.

   Parámetros (se piden al desplegar, no van en el código):
     NOTIFY_EMAIL  correo que recibe los avisos
   ───────────────────────────────────────────────────────────── */
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { defineString } = require('firebase-functions/params');
const { logger } = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

const NOTIFY_EMAIL = defineString('NOTIFY_EMAIL', { description: 'Correo que recibe el aviso de cada registro nuevo' });

const DESECHABLES = new Set(['mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com', 'temp-mail.org', 'yopmail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com', 'dispostable.com', 'maildrop.cc', 'throwawaymail.com', 'fakeinbox.com', 'mintemail.com', 'emailondeck.com', 'mohmal.com', 'tempail.com', 'moakt.com']);
const ACORTADORES = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'cutt.ly', 'rebrand.ly', 'shorturl.at', 'tiny.cc', 'rb.gy', 'buff.ly']);

// Desactiva enlaces y limpia caracteres de control para el texto del correo.
function seguro(v) {
  return String(v == null ? '' : v)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/https?:\/\//gi, (m) => m.toLowerCase().replace('http', 'hxxp'))
    .replace(/\./g, '[.]')
    .slice(0, 200);
}

function señales(d, padron) {
  const s = [];
  const dom = String(d.correo || '').split('@')[1] || '';
  if (DESECHABLES.has(dom)) s.push('correo desechable');
  if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{2,80}$/.test(d.nombre || '') || String(d.nombre || '').split(' ').length < 2) s.push('nombre con formato raro');
  if (/(.)\1{3,}/.test(d.nombre || '')) s.push('nombre con letras repetidas');
  if (d.portafolio) {
    try {
      const u = new URL(d.portafolio);
      const h = u.hostname.replace(/^www\./, '');
      if (u.protocol !== 'https:' || u.username || u.password) s.push('portafolio con enlace inseguro');
      if (ACORTADORES.has(h)) s.push('portafolio con acortador');
      if (/^xn--|\.xn--/.test(u.hostname)) s.push('portafolio con dominio internacionalizado (posible suplantación)');
    } catch (e) { s.push('portafolio inválido'); }
  }
  if (!padron) s.push('matrícula fuera del padrón');
  else if (padron.perfil && padron.perfil !== d.perfil) s.push('perfil distinto al del padrón');
  return s;
}

exports.notificarRegistro = onDocumentCreated(
  { document: 'registros/{matricula}', region: 'us-central1', retry: false, maxInstances: 5 },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const d = snap.data();
    const mat = event.params.matricula;

    const padronSnap = await db.doc(`padron/${mat}`).get();
    const padron = padronSnap.exists ? padronSnap.data() : null;

    // Ráfaga: muchos registros nuevos en 10 minutos indica abuso.
    const hace10 = admin.firestore.Timestamp.fromMillis(Date.now() - 10 * 60 * 1000);
    const recientes = await db.collection('registros').where('creado', '>', hace10).count().get();
    const rafaga = recientes.data().count > 30;

    const s = señales(d, padron);
    if (rafaga) s.push('ráfaga de registros (más de 30 en 10 minutos)');
    const estado = s.length ? 'sospechoso' : 'ok';

    await snap.ref.set({ revision: { estado, señales: s, revisado: admin.firestore.FieldValue.serverTimestamp() } }, { merge: true });

    // Durante una ráfaga se manda un solo aviso por hora en lugar de uno por registro.
    if (rafaga) {
      const lockRef = db.doc('sistema/aviso-rafaga');
      const lock = await lockRef.get();
      if (lock.exists && Date.now() - lock.data().t.toMillis() < 60 * 60 * 1000) return;
      await lockRef.set({ t: admin.firestore.FieldValue.serverTimestamp() });
    }

    const perfil = d.perfil === 'alumno' ? 'Alumno actual' : 'ExLAED';
    const lineas = [
      `Nuevo registro en Comunidad LAED (${perfil})`,
      estado === 'sospechoso' ? `\nATENCIÓN: revisar antes de usar. Señales: ${s.join('; ')}\n` : '',
      `Matrícula: ${seguro(mat)}`,
      `Nombre: ${seguro(d.nombre)}`,
      `Correo: ${seguro(d.correo)}`,
      `Teléfono: ${seguro(d.telefono) || '—'}`,
      `Ciudad: ${seguro(d.ciudad) || '—'}`,
      d.perfil === 'alumno' ? `Semestre: ${seguro(d.semestre)}` : `Año de egreso: ${seguro(d.generacion)}`,
      d.perfil === 'alumno' ? '' : `Estudio / puesto: ${seguro(d.estudio) || '—'} / ${seguro(d.puesto) || '—'}`,
      `Disciplinas: ${(d.disciplinas || []).map(seguro).join(', ') || '—'}`,
      `Portafolio (enlace desactivado): ${seguro(d.portafolio) || '—'}`,
      `Avisos de vacantes: ${d.alertas ? 'sí' : 'no'}`,
      '',
      'Este aviso es automático. Los datos completos están en Firestore > registros.',
      'LAED nunca pide contraseñas por correo: si alguien te escribe pidiéndolas, es phishing.'
    ].filter((l) => l !== '');

    await db.collection('mail').add({
      to: NOTIFY_EMAIL.value(),
      message: {
        subject: `${estado === 'sospechoso' ? '[REVISAR] ' : ''}Nuevo registro Comunidad LAED · ${perfil} · ${mat}`,
        text: lineas.join('\n')
      }
    });
    logger.info('Aviso encolado', { matricula: mat, estado });
  }
);

/* ─────────────────────────────────────────────────────────────
   PRÁCTICAS PROFESIONALES

   avisarPractica   Se dispara al crear practicas/{id}: avisa a la
                    coordinación (NOTIFY_EMAIL) que hay una solicitud
                    por revisar. No escribe al estudio.

   enviarPractica   Se dispara cuando un profesor pasa una solicitud a
                    "enviando". Es el ÚNICO camino por el que una
                    solicitud llega a un estudio. Antes de enviar
                    comprueba en el servidor:
                      · que la solicitud estaba aprobada y el historial
                        tiene la aprobación,
                      · que quien aprobó y quien autorizó el envío son
                        cuentas con perfil "profesor" (o admin),
                      · que el estudio tiene un contacto de prácticas
                        activo en estudios_privado/{estudio_id}.
                    Si algo falla, la marca "error_envio" y no envía.
   ───────────────────────────────────────────────────────────── */
const { onDocumentUpdated } = require('firebase-functions/v2/firestore');
const AUTH_DOMAIN = 'laed.udem';   // = LAED_FIREBASE.authEmailDomain

async function esProfesor(matricula) {
  if (!/^[0-9]{5,8}$/.test(String(matricula || ''))) return false;
  try {
    const u = await admin.auth().getUserByEmail(`${matricula}@${AUTH_DOMAIN}`);
    const c = u.customClaims || {};
    return !u.disabled && (c.perfil === 'profesor' || c.admin === true);
  } catch (e) { return false; }
}

function portafolioSeguro(u) {
  try {
    const x = new URL(u);
    const h = x.hostname.replace(/^www\./, '');
    if (x.protocol !== 'https:' || x.username || x.password || ACORTADORES.has(h) || /(^|\.)xn--/.test(x.hostname)) return null;
    return x.toString();
  } catch (e) { return null; }
}

exports.avisarPractica = onDocumentCreated(
  { document: 'practicas/{id}', region: 'us-central1', maxInstances: 5 },
  async (event) => {
    const d = event.data && event.data.data();
    if (!d) return;
    await db.collection('mail').add({
      to: NOTIFY_EMAIL.value(),
      message: {
        subject: `Prácticas LAED · nueva solicitud por revisar · ${seguro(d.estudio_nombre)}`,
        text: [
          'Hay una solicitud de prácticas nueva esperando revisión de un profesor.',
          '',
          `Alumno: ${seguro(d.nombre)} (${seguro(d.matricula)}), ${seguro(d.semestre)}.º semestre`,
          `Estudio: ${seguro(d.estudio_nombre)}${d.convenio ? ' (convenio LAED)' : ' (sin convenio)'}`,
          `Área: ${seguro(d.area)}`,
          '',
          'Revísala en Comunidad LAED > Prácticas > Panel del profesor.',
          'Nada se envía al estudio hasta que un profesor la apruebe y autorice el envío.'
        ].join('\n')
      }
    });
  }
);

exports.enviarPractica = onDocumentUpdated(
  { document: 'practicas/{id}', region: 'us-central1', maxInstances: 5 },
  async (event) => {
    const antes = event.data.before.data();
    const d = event.data.after.data();
    if (!d || d.estado !== 'enviando' || (antes && antes.estado === 'enviando')) return;
    const ref = event.data.after.ref;

    const falla = async (motivo) => {
      logger.warn('Envío de práctica detenido', { id: event.params.id, motivo });
      await ref.update({
        estado: 'error_envio',
        actualizado: admin.firestore.FieldValue.serverTimestamp(),
        historial: admin.firestore.FieldValue.arrayUnion({ estado: 'error_envio', por: 'Sistema', fecha: admin.firestore.Timestamp.now(), nota: motivo })
      });
    };

    // 1. Aprobación real de un profesor.
    const hist = Array.isArray(d.historial) ? d.historial : [];
    if (!antes || !['aprobada', 'error_envio'].includes(antes.estado)) return falla('La solicitud no estaba aprobada.');
    if (!hist.some((h) => h && h.estado === 'aprobada')) return falla('No hay aprobación en el historial.');
    if (!(await esProfesor(d.aprobado_por))) return falla('Quien aprobó no es una cuenta de profesor.');
    if (!(await esProfesor(d.envio_autorizado_por))) return falla('Quien autorizó el envío no es una cuenta de profesor.');

    // 2. Contacto del estudio (lo registra la coordinación; nunca viene del alumno).
    const est = await db.collection('estudios_privado').doc(String(d.estudio_id)).get();
    const c = est.exists ? est.data() : null;
    if (!c || c.activo !== true || !/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(c.correo_practicas || '')) {
      return falla('El estudio no tiene un contacto de prácticas activo. La coordinación debe registrarlo en estudios_privado.');
    }
    if (c.vigencia && new Date(c.vigencia + 'T23:59:59') < new Date()) return falla('El convenio con este estudio está vencido.');

    const port = portafolioSeguro(d.portafolio);
    if (!port) return falla('El enlace del portafolio no es seguro.');

    // 3. PDF: enlace firmado por 30 días (solo si existe).
    let pdfUrl = '';
    if (d.pdf && d.pdf.ruta && d.pdf.ruta.startsWith(`practicas/${d.matricula}/`)) {
      try {
        const [u] = await admin.storage().bucket().file(d.pdf.ruta).getSignedUrl({ action: 'read', expires: Date.now() + 30 * 24 * 3600 * 1000 });
        pdfUrl = u;
      } catch (e) { logger.warn('No se pudo firmar el PDF', { id: event.params.id }); }
    }

    const limpio = (v) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ');
    await db.collection('mail').add({
      to: c.correo_practicas,
      cc: NOTIFY_EMAIL.value(),
      replyTo: d.correo,
      message: {
        subject: `Solicitud de prácticas profesionales · LAED UDEM · ${limpio(d.nombre)}`,
        text: [
          `Hola${c.nombre_contacto ? ' ' + limpio(c.nombre_contacto) : ''}:`,
          '',
          `La Licenciatura en Animación y Efectos Digitales (LAED) de la Universidad de Monterrey te comparte la solicitud de prácticas de ${limpio(d.nombre)}, revisada y aprobada por su profesor.`,
          '',
          `Alumno: ${limpio(d.nombre)}`,
          `Semestre: ${limpio(d.semestre)}.º`,
          `Correo: ${limpio(d.correo)}`,
          `Área de interés: ${limpio(d.area)}`,
          `Portafolio: ${port}`,
          pdfUrl ? `CV / portafolio en PDF (enlace válido 30 días): ${pdfUrl}` : '',
          '',
          'Motivo:',
          limpio(d.motivo),
          '',
          'Puedes responder este correo para contactar directamente al alumno. Para dudas sobre el convenio, escribe a la coordinación de LAED (en copia).'
        ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n')
      }
    });
    await db.collection('mail').add({
      to: d.correo,
      message: {
        subject: `Tu solicitud de prácticas se envió a ${limpio(d.estudio_nombre)}`,
        text: `Hola ${limpio(d.nombre)}:\n\nTu profesor aprobó tu solicitud y ya se envió a ${limpio(d.estudio_nombre)}. Sigue su estado en Comunidad LAED > Prácticas > Mis solicitudes.\n\nLAED nunca te pedirá tu contraseña por correo.`
      }
    });
    await ref.update({
      estado: 'enviada',
      actualizado: admin.firestore.FieldValue.serverTimestamp(),
      historial: admin.firestore.FieldValue.arrayUnion({ estado: 'enviada', por: 'Sistema', fecha: admin.firestore.Timestamp.now(), nota: 'Enviada al contacto de prácticas del estudio.' })
    });
    logger.info('Práctica enviada', { id: event.params.id, estudio: d.estudio_id });
  }
);
