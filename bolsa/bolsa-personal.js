/* ─────────────────────────────────────────────────────────────
   LAED · BOLSA DE TRABAJO · ESPACIO PERSONAL  (bolsa-personal.js)

   Datos privados de cada ExLAED, guardados en Firestore:
     postulaciones/{uid}/items/{id}   bitácora de postulaciones
     cartas/{uid}/versiones/{id}      versiones de cover letters
   Las reglas solo dejan leer y escribir a la persona dueña (ni otros
   miembros ni la administración). En modo demostración (localhost) los
   datos viven solo en memoria mientras la pestaña esté abierta.

   Interfaz: window.LAEDPersonal = { listo, postulaciones, cartas, idDe }
   ───────────────────────────────────────────────────────────── */
(function (global) {
  var ESTADOS = [
    ['por_aplicar', 'Por aplicar'], ['aplicado', 'Aplicado'], ['en_revision', 'En revisión'],
    ['entrevista', 'Entrevista'], ['seleccionado', 'Seleccionado'], ['rechazado', 'Rechazado']
  ];

  /* Id estable para no registrar la misma vacante dos veces: el id de la bolsa o, en una
     postulación manual, la empresa y el puesto normalizados. */
  function normal(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function idDe(v) {
    var base = v.vacanteId ? 'v-' + normal(v.vacanteId) : 'm-' + normal(v.empresa) + '-' + normal(v.vacante);
    base = base.slice(0, 64).replace(/-+$/, '');
    return base.length >= 6 ? base : (base + '-vacante').slice(0, 64);
  }
  /* Texto plano: las reglas no aceptan < > { } \ */
  function limpio(s, max) { return String(s || '').replace(/[<>{}\\]/g, '').slice(0, max); }

  var uid = null, fb = null, DEMO = global.LAEDAuth && LAEDAuth.demo;
  var memoria = { postulaciones: new Map(), cartas: new Map() };

  function listo(sesion) {
    uid = sesion && sesion.uid;
    if (DEMO) return Promise.resolve();
    return LAEDAuth.firebase().then(function (f) { fb = f; });
  }
  function col(nombre) { return fb.fs.collection(fb.db, nombre, uid, nombre === 'postulaciones' ? 'items' : 'versiones'); }
  function ref(nombre, id) { return fb.fs.doc(col(nombre), id); }
  function ahora() { return fb.fs.serverTimestamp(); }
  function hoyISO() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }

  /* ── Bitácora de postulaciones ── */
  var postulaciones = {
    ESTADOS: ESTADOS,
    listar: function () {
      if (DEMO) return Promise.resolve(Array.from(memoria.postulaciones.values()));
      return fb.fs.getDocs(col('postulaciones')).then(function (s) { return s.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); });
    },
    /* Crea; si ya existe, no la duplica y avisa con { existe: true } */
    crear: function (v) {
      var id = idDe(v), estado = v.estado || 'por_aplicar';
      var d = { vacante: limpio(v.vacante, 200), empresa: limpio(v.empresa, 120), url: /^https:\/\//.test(v.url || '') ? String(v.url).slice(0, 600) : '',
        fechaAplicacion: v.fechaAplicacion || (estado === 'por_aplicar' ? '' : hoyISO()), estado: estado,
        notas: limpio(v.notas, 2000), vacanteId: limpio(v.vacanteId, 80), historial: [{ estado: estado, fecha: hoyISO() }] };
      if (d.vacante.length < 2 || !d.empresa) return Promise.reject(new Error('Escribe el puesto y el estudio.'));
      if (DEMO) {
        if (memoria.postulaciones.has(id)) return Promise.resolve({ existe: true, id: id });
        d.id = id; d.creado = d.actualizado = new Date(); memoria.postulaciones.set(id, d);
        return Promise.resolve({ id: id });
      }
      var r = ref('postulaciones', id);
      return fb.fs.runTransaction(fb.db, function (t) {
        return t.get(r).then(function (s) {
          if (s.exists()) return { existe: true, id: id };
          d.creado = ahora(); d.actualizado = ahora();
          t.set(r, d);
          return { id: id };
        });
      });
    },
    /* Cambia estado, fecha y notas; cada cambio de estado se agrega al historial */
    actualizar: function (actual, cambios) {
      var hist = (actual.historial || []).slice();
      var estado = cambios.estado || actual.estado;
      if (estado !== actual.estado) hist.push({ estado: estado, fecha: hoyISO() });
      if (hist.length > 60) hist = hist.slice(hist.length - 60);
      var fecha = cambios.fechaAplicacion != null ? cambios.fechaAplicacion : actual.fechaAplicacion;
      if (!fecha && estado !== 'por_aplicar') fecha = hoyISO();
      var d = { estado: estado, fechaAplicacion: fecha, notas: limpio(cambios.notas != null ? cambios.notas : actual.notas, 2000), historial: hist };
      if (DEMO) { Object.assign(memoria.postulaciones.get(actual.id), d, { actualizado: new Date() }); return Promise.resolve(); }
      d.actualizado = ahora();
      return fb.fs.updateDoc(ref('postulaciones', actual.id), d);
    },
    borrar: function (id) {
      if (DEMO) { memoria.postulaciones.delete(id); return Promise.resolve(); }
      return fb.fs.deleteDoc(ref('postulaciones', id));
    }
  };

  /* ── Versiones de cover letters (copias personales; la plantilla nunca se modifica) ── */
  var cartas = {
    listar: function () {
      if (DEMO) return Promise.resolve(Array.from(memoria.cartas.values()));
      return fb.fs.getDocs(col('cartas')).then(function (s) { return s.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); });
    },
    guardar: function (v, id) {
      var d = { titulo: limpio(v.titulo, 120) || 'Cover letter', contenido: limpio(v.contenido, 12000), campos: JSON.stringify(v.campos || {}).slice(0, 8000),
        estudio: limpio(v.estudio, 120), puesto: limpio(v.puesto, 120) };
      if (!d.contenido.trim()) return Promise.reject(new Error('Escribe tu carta antes de guardarla.'));
      if (DEMO) {
        id = id || 'demo-' + Date.now();
        var prev = memoria.cartas.get(id);
        memoria.cartas.set(id, Object.assign({ id: id, creado: prev ? prev.creado : new Date() }, d, { actualizado: new Date() }));
        return Promise.resolve(id);
      }
      d.actualizado = ahora();
      if (id) return fb.fs.updateDoc(ref('cartas', id), d).then(function () { return id; });
      d.creado = ahora();
      return fb.fs.addDoc(col('cartas'), d).then(function (r) { return r.id; });
    },
    borrar: function (id) {
      if (DEMO) { memoria.cartas.delete(id); return Promise.resolve(); }
      return fb.fs.deleteDoc(ref('cartas', id));
    }
  };

  global.LAEDPersonal = { listo: listo, postulaciones: postulaciones, cartas: cartas, idDe: idDe };
})(window);
