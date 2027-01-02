import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerInvitacion, enlaceSala } from '../js/salacodigo.js';
import { qrcode } from '../js/vendor/qrcode.js';
globalThis.self = globalThis;
await import('../js/vendor/jsQR.js');

const WEB = 'https://ejemplo.test/torneo/', AQUI = WEB + 'cartas/?sala=ACDEF';

test('un QR de la misma página da el código y lo que va después de #', () => {
  assert.deepEqual(leerInvitacion(WEB + 'cartas/?sala=MNPQR', AQUI), { codigo: 'MNPQR', clave: '', otro: '' });
  assert.deepEqual(leerInvitacion(WEB + 'cartas/?sala=MNPQR#CLAVE', AQUI), { codigo: 'MNPQR', clave: 'CLAVE', otro: '' });
});
test('un QR de otro juego de aquí abre ese juego; una página ajena nunca', () => {
  assert.equal(leerInvitacion(WEB + 'mesa/?sala=MNPQR', AQUI).otro, WEB + 'mesa/?sala=MNPQR');
  assert.deepEqual(leerInvitacion('https://ajena.test/torneo/mesa/?sala=MNPQR#X', AQUI), { codigo: 'MNPQR', clave: '', otro: '' });
});
test('lo que no es una invitación se ignora', () => {
  for (const t of ['', 'hola mundo', 'https://ejemplo.test/', 'WIFI:S:casa;;', WEB + 'mesa/?sala=MAL']) assert.equal(leerInvitacion(t, AQUI), null);
});

// Dibuja el QR girado y con ruido sobre gris, como lo vería una cámara, y lo lee de vuelta.
function foto(texto, lado, giro, ruido, w = 800, h = 450) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  const n = q.getModuleCount(), t = n + 8, px = new Uint8ClampedArray(w * h * 4), c = Math.cos(giro), s = Math.sin(giro);
  let z = 7; const az = () => (z = z * 16807 % 2147483647) / 2147483647;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = x - w / 2, b = y - h / 2, u = Math.floor(((a * c + b * s) / lado + .5) * t), v = Math.floor(((b * c - a * s) / lado + .5) * t);
    const dentro = u >= 0 && v >= 0 && u < t && v < t, m = u >= 4 && v >= 4 && u < n + 4 && v < n + 4 && q.isDark(v - 4, u - 4);
    const g = (dentro ? (m ? 45 : 215) : 110) + (az() - .5) * ruido, i = (y * w + x) * 4;
    px[i] = px[i + 1] = px[i + 2] = g; px[i + 3] = 255;
  }
  return [px, w, h];
}
test('el lector entiende los QR de las salas, torcidos, pequeños o con ruido', () => {
  const url = enlaceSala('https://siangonzalez.github.io/torneo-mesa/revancha/', 'MNPQR') + '#ABCDEFGH';
  // La cámara ve muchas tomas seguidas y la mano nunca está quieta: basta con que una se lea
  for (const [lado, giro, ruido] of [[380, 0, 0], [300, .3, 60], [220, -.5, 40], [170, 1.2, 30], [340, 3.1, 80]])
    assert.ok([0, .02, .05, .09, .14].some(d => self.jsQR(...foto(url, lado, giro + d, ruido), { inversionAttempts: 'dontInvert' })?.data === url), `lado ${lado}, giro ${giro}`);
});
