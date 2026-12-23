#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────
   LAED · COPIA DE LAS VACANTES A FIRESTORE (opcional)
   scripts/sincronizar-firestore.mjs

   Lo corre el workflow diario solo si existe el secreto
   FIREBASE_SERVICE_ACCOUNT en GitHub (Settings → Secrets and
   variables → Actions). Mientras no exista, el portal funciona igual
   leyendo bolsa/vacantes.json.

   - vacantes/{id}: una ficha por vacante activa (se crean/actualizan).
   - Las que ya no vienen en el archivo se marcan activa: false
     (no se borran, para conservar el historial).
   - sistema/bolsa: fecha de la última actualización y conteos.
   ───────────────────────────────────────────────────────────── */
import { readFileSync } from 'node:fs';
import admin from 'firebase-admin';

const cred = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!cred) { console.log('Sin FIREBASE_SERVICE_ACCOUNT: no se sincroniza Firestore.'); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(cred)) });
const db = admin.firestore();

const data = JSON.parse(readFileSync(new URL('../bolsa/vacantes.json', import.meta.url), 'utf8'));
const ahora = admin.firestore.FieldValue.serverTimestamp();
const activas = new Set(data.vacantes.map((v) => v.id));

let lote = db.batch(), n = 0;
async function escribir(ref, doc) {
  lote.set(ref, doc, { merge: true });
  if (++n % 400 === 0) { await lote.commit(); lote = db.batch(); }
}
for (const v of data.vacantes) await escribir(db.doc(`vacantes/${v.id}`), { ...v, activa: true, vistaEn: ahora });
const previas = await db.collection('vacantes').where('activa', '==', true).get();
for (const d of previas.docs) if (!activas.has(d.id)) await escribir(d.ref, { activa: false, retiradaEn: ahora });
await escribir(db.doc('sistema/bolsa'), { generado: data.generado, total: data.total, por_fuente: data.por_fuente || null, estudios: data.estudios || [], actualizado: ahora });
await lote.commit();
console.log(`Firestore: ${data.vacantes.length} vacantes activas sincronizadas.`);
