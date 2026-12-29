import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../js/cah.js';
import { NEGRAS, BLANCAS } from '../js/cahcartas.js';
import { NEGRAS_ES, BLANCAS_ES } from '../js/cahes.js';
import { nuevoCodigo, limpiarCodigo, enlaceSala, qrSVG, LARGO } from '../js/salacodigo.js';

const mesa = (n, meta = 7) => { let s = C.nueva(meta); for (let i = 0; i < n; i++) s = C.entrar(s, 'u' + i, 'J' + i); return s; };
const otros = s => s.jug.filter(j => j.id !== s.zar);
const todosJuegan = s => { for (const j of otros(s)) s = C.jugar(s, j.id, C.jugador(s, j.id).m.slice(0, C.pick(s.negra))); return s; };
const hastaResultado = s => { s = todosJuegan(s); while (s.abiertas < s.jugadas.length) s = C.abrir(s, s.zar); return C.elegir(s, s.zar, 0); };
const sinRepetir = s => {
  const v = [...s.mb, ...s.jug.flatMap(j => j.m), ...s.jugadas.flatMap(x => x.c)];
  assert.equal(new Set(v).size, v.length, 'una carta está en dos lugares');
};

test('mazo completo y sin repetidas', () => {
  assert.equal(NEGRAS.length, 90); assert.equal(BLANCAS.length, 508);
  assert.equal(new Set(BLANCAS).size, 508); assert.equal(new Set(NEGRAS).size, 90);
  const p = NEGRAS.map((_, i) => C.pick(i));
  assert.deepEqual([1, 2, 3].map(n => p.filter(x => x === n).length), [77, 12, 1]);
  assert.ok(!BLANCAS.some(t => /TKTK|  /.test(t)));
});

test('la versión en español calza carta por carta', () => {
  assert.equal(NEGRAS_ES.length, NEGRAS.length); assert.equal(BLANCAS_ES.length, BLANCAS.length);
  NEGRAS.forEach((t, i) => assert.equal(NEGRAS_ES[i].split('_').length, t.split('_').length, `negra ${i}: ${NEGRAS_ES[i]}`));
  assert.ok([...NEGRAS_ES, ...BLANCAS_ES].every(t => t.trim() === t && t.length > 1));
  assert.equal(new Set(BLANCAS_ES).size, 508); assert.ok(!BLANCAS_ES.some(t => t.includes('_')));
});

test('cambiar de idioma no cambia las cartas y se conserva al repetir', () => {
  const s = C.iniciar(mesa(3)), e = C.cambiarIdioma(s, 'en');
  assert.equal(s.idioma, 'es'); assert.equal(e.idioma, 'en'); assert.deepEqual(e.jug, s.jug); assert.equal(e.negra, s.negra);
  assert.equal(C.cambiarIdioma(e, 'en'), null); assert.equal(C.cambiarIdioma(e, 'fr'), null);
  assert.equal(C.iniciar({ ...e, fase: 'fin' }).idioma, 'en');
  const i = NEGRAS.indexOf('Why am I sticky?');
  assert.deepEqual(C.completar(i, [0], 'es'), { partes: [{ t: NEGRAS_ES[i], b: false }], extra: [BLANCAS_ES[0]] });
});

test('se necesitan 3; al repartir todos tienen 10 distintas', () => {
  assert.equal(C.iniciar(mesa(2)), null);
  const s = C.iniciar(mesa(5));
  assert.equal(s.fase, 'jugar'); assert.ok(s.jug.every(j => j.m.length === 10)); sinRepetir(s);
});

test('al jugar una carta llega otra nueva; no se juega dos veces ni con cartas ajenas', () => {
  let s = C.iniciar(mesa(4)); while (C.pick(s.negra) !== 1) s = C.iniciar(mesa(4));
  const [a, b] = otros(s), carta = a.m[3];
  const t = C.jugar(s, a.id, [carta]), mano = C.jugador(t, a.id).m;
  assert.equal(mano.length, 10); assert.ok(!mano.includes(carta)); assert.ok(!a.m.includes(mano[9]));
  assert.equal(C.jugar(t, a.id, [mano[0]]), null);
  assert.equal(C.jugar(s, a.id, [b.m[0]]), null);
  assert.equal(C.jugar(s, s.zar, [C.jugador(s, s.zar).m[0]]), null);
  assert.equal(C.jugar(s, a.id, a.m.slice(0, 2)), null);
});

test('solo el Czar abre y elige, y solo cuando están todas abiertas', () => {
  let s = todosJuegan(C.iniciar(mesa(4)));
  assert.equal(s.fase, 'juzgar'); assert.equal(s.jugadas.length, 3);
  assert.equal(C.elegir(s, s.zar, 0), null); assert.equal(C.abrir(s, otros(s)[0].id), null);
  for (let i = 0; i < 3; i++) s = C.abrir(s, s.zar);
  assert.equal(C.abrir(s, s.zar), null);
  const r = C.elegir(s, s.zar, 1);
  assert.equal(r.fase, 'resultado'); assert.equal(C.jugador(r, s.jugadas[1].id).p, 1);
});

test('siguiente rota el Czar y no salta dos rondas con dos toques', () => {
  const r = hastaResultado(C.iniciar(mesa(4))), i = r.jug.findIndex(j => j.id === r.zar);
  const s = C.siguiente(r, r.ronda);
  assert.equal(s.zar, r.jug[(i + 1) % 4].id);
  assert.equal(C.siguiente(s, r.ronda), null);
});

test('la partida acaba en la meta', () => {
  let s = C.iniciar(mesa(3, 5)), n = 0;
  while (s.fase !== 'fin' && n++ < 60) { s = hastaResultado(s); s = C.siguiente(s, s.ronda); }
  assert.equal(s.motivo, 'meta'); assert.equal(C.posiciones(s)[0].p, 5);
});

test('sin meta, acaba cuando se acaban las cartas, con 3 y con 16 personas', () => {
  for (const [n, motivo] of [[3, 'negras'], [16, 'blancas']]) {
    let s = C.iniciar(mesa(n, 0)), k = 0;
    while (s.fase !== 'fin' && k++ < 200) { s = hastaResultado(s); sinRepetir(s); s = C.siguiente(s, s.ronda); }
    assert.equal(s.motivo, motivo);
  }
});

test('entrar: nombre repetido, recuperar puesto, llegar tarde', () => {
  let s = C.iniciar(mesa(3));
  assert.equal(C.jugador(C.entrar(s, 'x', 'j1', ['u1']), 'x').n, 'j1 2');
  const z = C.jugador(s, s.zar), r = C.entrar(s, 'x', z.n.toLowerCase(), []);
  assert.equal(r.jug.length, 3); assert.equal(r.zar, 'x'); assert.deepEqual(C.jugador(r, 'x').m, z.m);
  const t = C.entrar(s, 'y', 'Tarde'); assert.equal(C.jugador(t, 'y').m.length, 10); sinRepetir(t);
  assert.equal(C.entrar(s, 'u0', 'J0'), null);
});

test('si alguien se va, la ronda no se queda trabada', () => {
  let s = C.iniciar(mesa(5)); const [a, b, c, d] = otros(s);
  for (const j of [a, b, c]) s = C.jugar(s, j.id, j.m.slice(0, C.pick(s.negra)));
  assert.equal(C.retirar(s, d.id).fase, 'juzgar');
  const i = s.jug.findIndex(j => j.id === s.zar), sinZar = C.retirar(s, s.zar);
  assert.equal(sinZar.fase, 'jugar'); assert.equal(sinZar.ronda, 2); assert.equal(sinZar.zar, s.jug[(i + 1) % 5].id); sinRepetir(sinZar);
  assert.equal(C.noEsperar(s, s.zar).fase, 'juzgar'); assert.equal(C.noEsperar(s, a.id), null);
  assert.equal(C.retirar(C.iniciar(mesa(3)), 'u0').motivo, 'gente');
  const res = hastaResultado(C.iniciar(mesa(4))), k = res.jug.findIndex(j => j.id === res.zar), q = C.retirar(res, res.zar);
  assert.equal(C.siguiente(q, q.ronda).zar, res.jug[(k + 1) % 4].id);
});

test('cambiar una carta que no se entiende', () => {
  const s = C.iniciar(mesa(3)), a = s.jug[0], e = C.noEntiendo(s, a.id, a.m[0]);
  assert.equal(C.jugador(e, a.id).m.length, 10); assert.ok(!C.jugador(e, a.id).m.includes(a.m[0]));
  assert.deepEqual([e.aviso.n, e.aviso.c], [a.n, a.m[0]]); sinRepetir(e);
});

test('completar pone las blancas en los espacios o aparte', () => {
  const dos = NEGRAS.findIndex(t => t.startsWith('Having problems')), preg = NEGRAS.indexOf('Why am I sticky?');
  assert.equal(C.completar(dos, [0, 1]).partes.map(p => p.t).join(''), `Having problems with ${BLANCAS[0].slice(0, -1)}? Try ${BLANCAS[1].slice(0, -1)}!`);
  assert.deepEqual(C.completar(preg, [0]), { partes: [{ t: 'Why am I sticky?', b: false }], extra: [BLANCAS[0]] });
});

test('códigos de sala y QR', () => {
  for (let i = 0; i < 200; i++) { const c = nuevoCodigo(); assert.equal(c.length, LARGO); assert.equal(limpiarCodigo(' ' + c.toLowerCase()), c); }
  const e = enlaceSala('https://x.io/t/cartas/index.html?sala=VIEJA#a', 'ACDEF');
  assert.equal(e, 'https://x.io/t/cartas/index.html?sala=ACDEF'); assert.equal(limpiarCodigo(e), 'ACDEF');
  assert.equal(limpiarCodigo('<b>12'), ''); assert.match(qrSVG(e), /^<svg/);
});

test('la página y los módulos nuevos usan la misma versión que sw.js y se guardan', () => {
  const leer = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), sw = leer('sw.js');
  const v = sw.match(/APP_VERSION = '([\d.]+)'/)[1];
  for (const p of ['cartas/index.html', 'js/sala.js', 'js/salacodigo.js', 'js/cah.js']) {
    const usos = [...leer(p).matchAll(/["']\.{1,2}\/((?:js\/)?(?:vendor\/)?[a-z]+\.js)\?v=([\d.]+)["']/g)];
    assert.ok(usos.length, p);
    for (const [, m, ver] of usos) {
      assert.equal(ver, v, `${p}: ${m}`);
      assert.ok(sw.includes(`js/${m.replace(/^js\//, '')}\${V}`), `sw.js no guarda ${m}`);
    }
  }
});

test('tarjetas propias: se limpian, no se repiten y entran al mazo', () => {
  assert.equal(C.limpiarTarjeta('b', '  Mi   suegra_ '), 'Mi suegra.');
  assert.equal(C.limpiarTarjeta('b', '¿Qué?'), '¿Qué?');
  assert.equal(C.limpiarTarjeta('n', 'Odio ____ y __'), 'Odio _ y _');
  assert.equal(C.limpiarTarjeta('n', '_ _ _ _ a'), ''); assert.equal(C.limpiarTarjeta('n', ' _ '), ''); assert.equal(C.limpiarTarjeta('b', ' '), '');
  let s = C.agregarTarjetas(mesa(3), [{ k: 'b', t: 'Mi suegra' }, { k: 'b', t: 'mi SUEGRA.' }, { k: 'n', t: 'Odio _ y _.' }, { k: 'b', t: BLANCAS_ES[0] }, { k: 'z', t: 'no' }]);
  assert.deepEqual(s.prop, [{ k: 'b', t: 'Mi suegra.' }, { k: 'n', t: 'Odio _ y _.' }]);
  assert.equal(C.agregarTarjetas(s, [{ k: 'b', t: 'Mi suegra' }]), null);
  s = C.iniciar(s);
  assert.ok([...s.mb, ...s.jug.flatMap(j => j.m)].includes(1000)); assert.ok([...s.mn, s.negra].includes(1001)); sinRepetir(s);
  assert.equal(C.pick(1001, s.prop), 2);
  assert.deepEqual(C.completar(1001, [1000, 1000], 'en', s.prop).partes.map(p => p.t).join(''), 'Odio Mi suegra y Mi suegra.');
});

test('tarjeta propia a mitad de partida: se suma al mazo, se quita desde la siguiente', () => {
  const s = C.iniciar(mesa(3)), a = C.agregarTarjetas(s, [{ k: 'b', t: 'Nueva' }, { k: 'n', t: '¿Quién fue?' }]);
  assert.equal(a.mb.length, s.mb.length + 1); assert.equal(a.mn.length, s.mn.length + 1); sinRepetir(a);
  const q = C.quitarTarjeta(a, 'b', 'Nueva.');
  assert.deepEqual(q.mb, a.mb); assert.equal(C.blanca(q, 1000), 'Nueva.'); assert.equal(C.quitarTarjeta(q, 'b', 'Nueva.'), null);
  const r = C.agregarTarjetas(q, [{ k: 'b', t: 'Nueva' }]); assert.deepEqual(r.mb, a.mb); assert.equal(r.prop.length, 2);
  const otra = C.iniciar({ ...q, fase: 'fin' });
  assert.deepEqual(otra.prop, [{ k: 'n', t: '¿Quién fue?' }]); assert.ok(![...otra.mb, ...otra.jug.flatMap(j => j.m)].some(c => c >= 1000));
  assert.ok([...otra.mn, otra.negra].includes(1000));
});

test('con el máximo de tarjetas propias la sala cabe en Firebase, y una sala vieja sin ellas sigue', () => {
  const s = C.agregarTarjetas(mesa(16), Array.from({ length: 200 }, (_, i) => ({ k: i % 2 ? 'b' : 'n', t: ('"' + i + '" ').repeat(40) })));
  assert.equal(s.prop.length, C.MAX_PROPIAS); assert.ok(JSON.stringify(C.iniciar(s)).length < 60000);
  const v = mesa(3); delete v.prop; assert.equal(C.iniciar(v).prop.length, 0); assert.equal(C.agregarTarjetas(v, [{ k: 'b', t: 'Hola' }]).prop.length, 1);
});
