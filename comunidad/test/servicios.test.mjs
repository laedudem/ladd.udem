// Servicios.gs: correo para crear o restablecer contraseña con dirección de regreso («Continuar»).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

function contexto(props, responde) {
  const llamadas = [];
  const S = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'coordinacion@udem.edu' }) },
    ScriptApp: { getOAuthToken: () => 'token' },
    Utilities: { formatDate: () => '2026-12-31' },
    UrlFetchApp: { fetch: (url, o) => { const c = JSON.parse(o.payload); llamadas.push(c); const [codigo, texto] = responde(c); return { getResponseCode: () => codigo, getContentText: () => texto }; } },
    console: { log() {}, error() {} }, JSON, Math, String, Number, parseInt, RegExp, Error, Date, Object, Array
  };
  const ctx = vm.createContext(S);
  vm.runInContext(readFileSync(new URL('../procesador/Nucleo.gs', import.meta.url), 'utf8'), ctx);
  vm.runInContext(readFileSync(new URL('../procesador/Servicios.gs', import.meta.url), 'utf8'), ctx);
  return { ctx, llamadas };
}

test('el enlace lleva la dirección de regreso del piloto, o ACCESO_URL si está configurada', () => {
  let { ctx, llamadas } = contexto({ PROYECTO_ID: 'comunidad-laed' }, () => [200, '{}']);
  assert.equal(vm.runInContext("enviarEnlaceContrasena('Ana@UDEM.edu')", ctx), true);
  assert.equal(llamadas[0].continueUrl, 'https://comunidad-laed.web.app/acceso/index.html?listo=1');
  assert.equal(llamadas[0].email, 'ana@udem.edu');
  ({ ctx, llamadas } = contexto({ PROYECTO_ID: 'comunidad-laed', ACCESO_URL: 'https://laedudem.github.io/ladd.udem/acceso/index.html?listo=1' }, () => [200, '{}']));
  vm.runInContext("enviarEnlaceContrasena('ana@udem.edu')", ctx);
  assert.match(llamadas[0].continueUrl, /^https:\/\/laedudem\.github\.io\//);
});

test('si Firebase no acepta la dirección de regreso, el correo sale igual sin ella; otros errores no se ocultan', () => {
  let { ctx, llamadas } = contexto({ PROYECTO_ID: 'comunidad-laed' }, (c) => c.continueUrl ? [400, '{"error":{"message":"UNAUTHORIZED_DOMAIN : Domain not allowlisted by project"}}'] : [200, '{}']);
  assert.equal(vm.runInContext("enviarEnlaceContrasena('ana@udem.edu')", ctx), true);
  assert.equal(llamadas.length, 2); assert.equal(llamadas[1].continueUrl, undefined);
  ({ ctx } = contexto({ PROYECTO_ID: 'comunidad-laed' }, () => [400, '{"error":{"message":"QUOTA_EXCEEDED"}}']));
  assert.throws(() => vm.runInContext("enviarEnlaceContrasena('ana@udem.edu')", ctx), /QUOTA_EXCEEDED/);
});
