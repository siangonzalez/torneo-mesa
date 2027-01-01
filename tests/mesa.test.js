import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/mesa.js';
import { JUEGOS, ESPECIALES } from '../js/mesacartas.js';

const semilla = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
const IDS = ['a', 'b', 'c', 'd', 'e', 'f'];
const sala = n => IDS.slice(0, n).reduce((s, id) => M.entrar(s, id, id.toUpperCase()), M.nueva());
const todas = [...Array(M.TOTAL).keys()];
const busca = (tipo, color, v = 0) => todas.find(c => M.carta(c).tipo === tipo && M.carta(c).color === color && M.carta(c).v === v);
const J = (c, v) => busca('juego', c, v), P = (c, v) => busca('problema', c, v), S = (c, v) => busca('solucion', c, v);
const E = (esp, v = 0) => todas.filter(c => M.carta(c).esp === esp)[v];
const enMesas = s => [...s.mazo, ...s.pila, ...s.jug.flatMap(j => [...j.m, ...j.t.flatMap(g => [g.c, ...g.x])])];
const cuadra = s => assert.deepEqual(enMesas(s).sort((x, y) => x - y), todas);
// Partida armada a mano: turno de 'a', con esas manos y mesas; lo demás queda en el mazo
function armar(manos, mesas) {
  const s = M.iniciar(sala(mesas.length), semilla(7));
  s.turno = 'a';
  s.jug.forEach((j, i) => { j.t = mesas[i].map(g => Array.isArray(g) ? { c: g[0], x: g.slice(1) } : { c: g, x: [] }); j.m = manos[i] || []; });
  const usadas = s.jug.flatMap(j => [...j.m, ...j.t.flatMap(g => [g.c, ...g.x])]);
  s.mazo = todas.filter(c => !usadas.includes(c)); s.pila = [];
  return s;
}
const mesaDe = (s, id) => M.jugador(s, id).t.map(g => [g.c, ...g.x]);
const claves = d => d.map(m => m.id + (m.c ?? '')).sort();

test('el mazo tiene las 68 cartas acordadas y todos los textos', () => {
  const n = f => todas.filter(c => f(M.carta(c))).length;
  assert.equal(M.TOTAL, 68);
  assert.deepEqual(['juego', 'problema', 'solucion', 'especial'].map(t => n(k => k.tipo === t)), [21, 17, 20, 10]);
  assert.deepEqual([0, 1, 2, 3, 4].map(x => n(k => k.tipo === 'juego' && k.color === x)), [5, 5, 5, 5, 1]);
  assert.deepEqual(Object.keys(ESPECIALES).map(x => n(k => k.esp === x)), [3, 3, 2, 1, 1]);
  assert.deepEqual(JUEGOS.map(j => [j.problemas.length, j.soluciones.length]), [[4, 4], [4, 4], [4, 4], [4, 4], [1, 4]]);
  for (const c of todas) { const t = M.titulo(c); assert.ok(t && t.length <= 45, `carta ${c}: ${t}`); }
});

test('de 2 a 6 personas, 3 cartas cada una', () => {
  assert.equal(M.iniciar(sala(1)), null);
  for (let n = 2; n <= 6; n++) { const s = M.iniciar(sala(n)); assert.ok(s.jug.every(j => j.m.length === 3)); cuadra(s); }
  assert.equal(M.entrar(sala(6), 'g', 'G'), null);
  assert.equal(M.entrar(M.entrar(M.nueva(), 'a', 'Ana'), 'b', 'ana', ['a']).jug[1].n, 'ana 2');
});

test('poner un juego: no se repite color; solo en tu turno y con tus cartas', () => {
  const s = armar([[J(0, 1), J(1), J(4)], [J(2)]], [[J(0)], []]);
  assert.equal(M.jugar(s, 'a', J(0, 1), [{ id: 'a' }]), null); assert.equal(M.sePuede(s, 'a', J(0, 1)), false);
  assert.equal(M.jugar(s, 'b', J(2), [{ id: 'b' }]), null); assert.equal(M.jugar(s, 'a', J(2), [{ id: 'a' }]), null);
  assert.equal(M.jugar(s, 'a', J(1), [{ id: 'b' }]), null); assert.equal(M.jugar(s, 'a', J(1)), null);
  const r = M.jugar(s, 'a', J(1), [{ id: 'a' }]);
  assert.deepEqual(mesaDe(r, 'a'), [[J(0)], [J(1)]]); assert.equal(M.jugador(r, 'a').m.length, 3); assert.equal(r.turno, 'b'); cuadra(r);
  assert.equal(M.jugar(r, 'a', J(4), [{ id: 'a' }]), null);
});

test('problemas: dañan, sacan de la mesa o gastan la protección; no tocan lo enfundado ni lo propio', () => {
  const s = armar([[P(0), P(4), P(1)]], [[J(0, 1)], [J(0), [J(1), P(1, 1)], [J(2), S(2)], [J(3), S(3), S(3, 1)]]]);
  assert.deepEqual(claves(M.destinos(s, 'a', P(0))), claves([{ id: 'b', c: J(0) }]));
  assert.deepEqual(claves(M.destinos(s, 'a', P(4))), claves([J(0), J(1), J(2)].map(c => ({ id: 'b', c }))));
  let r = M.jugar(s, 'a', P(0), [{ id: 'b', c: J(0) }]);
  assert.deepEqual(mesaDe(r, 'b')[0], [J(0), P(0)]); assert.equal(r.log[0].q, 'dana');
  r = M.jugar(s, 'a', P(1), [{ id: 'b', c: J(1) }]);
  assert.equal(mesaDe(r, 'b').length, 3); assert.equal(r.pila.length, 3); assert.equal(r.log[0].q, 'saca'); cuadra(r);
  r = M.jugar(s, 'a', P(4), [{ id: 'b', c: J(2) }]);
  assert.deepEqual(mesaDe(r, 'b')[2], [J(2)]); assert.equal(r.pila.length, 2); assert.equal(r.log[0].q, 'gasta'); cuadra(r);
  assert.equal(M.jugar(s, 'a', P(4), [{ id: 'b', c: J(3) }]), null); assert.equal(M.jugar(s, 'a', P(0), [{ id: 'a', c: J(0, 1) }]), null);
});

test('soluciones: arreglan, protegen y enfundan; el comodín acepta cualquier color', () => {
  const s = armar([[S(0), S(4), S(1)]], [[[J(0), P(0)], [J(1), S(1, 1)], [J(4), P(2)]], [J(0, 1)]]);
  let r = M.jugar(s, 'a', S(0), [{ id: 'a', c: J(0) }]); assert.deepEqual(mesaDe(r, 'a')[0], [J(0)]); cuadra(r);
  r = M.jugar(s, 'a', S(1), [{ id: 'a', c: J(1) }]); assert.equal(M.estadoDe(M.jugador(r, 'a').t[1]), 'enfundado'); assert.equal(r.log[0].q, 'enfunda');
  r = M.jugar(s, 'a', S(1), [{ id: 'a', c: J(4) }]); assert.deepEqual(mesaDe(r, 'a')[2], [J(4)]);
  assert.equal(M.destinos(s, 'a', S(4)).length, 3);
  assert.equal(M.jugar(s, 'a', S(0), [{ id: 'b', c: J(0, 1) }]), null);
  const p = M.jugar(armar([[S(0)]], [[J(0)], []]), 'a', S(0), [{ id: 'a', c: J(0) }]); assert.equal(M.estadoDe(M.jugador(p, 'a').t[0]), 'protegido');
});

test('robar: con lo que tenga encima; no un color repetido ni lo enfundado', () => {
  const s = armar([[E('robo')]], [[J(0)], [J(0, 1), [J(1), P(1)], [J(2), S(2), S(2, 1)], J(4)]]);
  assert.deepEqual(claves(M.destinos(s, 'a', E('robo'))), claves([{ id: 'b', c: J(1) }, { id: 'b', c: J(4) }]));
  const r = M.jugar(s, 'a', E('robo'), [{ id: 'b', c: J(1) }]);
  assert.deepEqual(mesaDe(r, 'a'), [[J(0)], [J(1), P(1)]]); assert.equal(mesaDe(r, 'b').length, 3); cuadra(r);
});

test('cambiar juegos: entre dos personas cualesquiera, sin dejar colores repetidos', () => {
  const s = armar([[E('cambio')]], [[J(0), J(1)], [J(1, 1), J(2)], [[J(3), S(3), S(3, 1)]]]), c = E('cambio');
  assert.ok(!M.destinos(s, 'a', c).some(m => m.id === 'c')); // enfundado
  assert.deepEqual(claves(M.destinos(s, 'a', c, [{ id: 'a', c: J(0) }])), claves([{ id: 'b', c: J(2) }]));
  assert.deepEqual(claves(M.destinos(s, 'a', c, [{ id: 'a', c: J(1) }])), claves([{ id: 'b', c: J(1, 1) }])); // mismo color sí
  assert.equal(M.jugar(s, 'a', c, [{ id: 'a', c: J(0) }, { id: 'b', c: J(1, 1) }]), null);
  assert.equal(M.jugar(s, 'a', c, [{ id: 'a', c: J(0) }]), null);
  const r = M.jugar(s, 'a', c, [{ id: 'a', c: J(0) }, { id: 'b', c: J(2) }]);
  assert.deepEqual(mesaDe(r, 'a'), [[J(2)], [J(1)]]); assert.deepEqual(mesaDe(r, 'b'), [[J(1, 1)], [J(0)]]); cuadra(r);
  const t = armar([[c]], [[], [J(0)], [J(1)]]); // entre otros dos
  assert.ok(M.jugar(t, 'a', c, [{ id: 'b', c: J(0) }, { id: 'c', c: J(1) }]));
});

test('mal perdedor: pasa uno o varios problemas, solo a juegos sanos y compatibles', () => {
  const c = E('pasar'), s = armar([[c]], [[[J(0), P(0)], [J(1), P(4)], [J(2), P(2)]], [J(0, 1), [J(2, 1), S(2)], J(3)]]);
  assert.deepEqual(claves(M.destinos(s, 'a', c)), claves([J(0), J(1)].map(x => ({ id: 'a', c: x })))); // el azul no tiene a dónde ir
  const uno = [{ id: 'a', c: J(0) }, { id: 'b', c: J(0, 1) }];
  assert.ok(M.completa(s, 'a', c, uno)); assert.ok(!M.completa(s, 'a', c, uno.slice(0, 1)));
  assert.equal(M.jugar(s, 'a', c, [...uno, { id: 'a', c: J(1) }, { id: 'b', c: J(0, 1) }]), null); // ya recibió uno
  const r = M.jugar(s, 'a', c, [...uno, { id: 'a', c: J(1) }, { id: 'b', c: J(3) }]);
  assert.deepEqual(mesaDe(r, 'a'), [[J(0)], [J(1)], [J(2), P(2)]]); assert.deepEqual(mesaDe(r, 'b'), [[J(0, 1), P(0)], [J(2, 1), S(2)], [J(3), P(4)]]); cuadra(r);
  assert.ok(M.meToca(r.log[0], 'b'));
});

test('pausa para el baño: los demás cambian la mano y juega otra vez el mismo', () => {
  const c = E('bano'), s = armar([[c], [0, 1, 2], [5, 6, 7]], [[], [], []]), r = M.jugar(s, 'a', c);
  assert.equal(r.turno, 'a'); assert.equal(r.num, s.num + 1); assert.ok(r.jug.every(j => j.m.length === 3));
  assert.ok([0, 1, 2, 5, 6, 7].every(x => r.pila.includes(x))); cuadra(r);
});

test('cambio de puesto: cambia la mesa completa, también lo enfundado', () => {
  const c = E('puesto'), s = armar([[c]], [[J(0)], [[J(1), S(1), S(1, 1)], J(0, 1)]]), r = M.jugar(s, 'a', c, [{ id: 'b' }]);
  assert.deepEqual(mesaDe(r, 'b'), [[J(0)]]); assert.equal(mesaDe(r, 'a').length, 2); cuadra(r);
});

test('gana con cuatro sin problemas; el comodín cuenta y un dañado no', () => {
  const s = armar([[J(3), J(4), S(0)]], [[[J(0), P(0)], J(1), J(2)], []]);
  assert.equal(M.jugar(s, 'a', J(3), [{ id: 'a' }]).fase, 'jugar');
  let r = armar([[J(4)]], [[J(0), J(1), [J(2), S(2)]], []]); r = M.jugar(r, 'a', J(4), [{ id: 'a' }]);
  assert.deepEqual([r.fase, r.gana, r.motivo, r.jug[0].v], ['fin', 'a', 'mesa', 1]);
  const d = armar([[S(0)]], [[[J(0), P(0)], J(1), J(2), J(3)], []]); assert.equal(M.jugar(d, 'a', S(0), [{ id: 'a', c: J(0) }]).gana, 'a');
  // Un intercambio puede darle la victoria a otra persona
  const x = armar([[E('cambio')]], [[], [J(0), J(1), J(2), [J(4), P(0)]], [J(3)]]);
  assert.equal(M.jugar(x, 'a', E('cambio'), [{ id: 'b', c: J(4) }, { id: 'c', c: J(3) }]).gana, 'b');
  const otra = M.iniciar(r); assert.equal(otra.jug[0].v, 1); assert.ok(otra.jug.every(j => !j.t.length)); cuadra(otra);
});

test('cambiar cartas: de 1 a 3, solo las propias', () => {
  const s = armar([[0, 1, 2]], [[], []]);
  assert.equal(M.cambiar(s, 'a', []), null); assert.equal(M.cambiar(s, 'a', [0, 0]), null); assert.equal(M.cambiar(s, 'a', [9]), null);
  const r = M.cambiar(s, 'a', [0, 1, 2]); assert.equal(M.jugador(r, 'a').m.length, 3); assert.equal(r.turno, 'b'); assert.equal(M.cambiar(r, 'a', r.jug[0].m), null); cuadra(r);
});

test('mazo agotado: se baraja la pila; si no hay nada, se salta a quien no tiene cartas', () => {
  const s = armar([[0, 1, 2], [5, 6, 7]], [[], []]); s.pila = s.mazo; s.mazo = [];
  const r = M.cambiar(s, 'a', [0]); assert.equal(M.jugador(r, 'a').m.length, 3); assert.equal(r.pila.length, 0); cuadra(r);
  const v = armar([[J(0)], [], [J(1)]], [[], [], []]); v.mazo = [];
  const w = M.jugar(v, 'a', J(0), [{ id: 'a' }]); assert.equal(w.turno, 'c');
  const f = M.jugar(w, 'c', J(1), [{ id: 'c' }]); assert.deepEqual([f.fase, f.motivo, f.gana], ['fin', 'cartas', null]);
});

test('salir en su turno, saltar a un ausente y quedar solo', () => {
  const s = M.iniciar(sala(3)); s.turno = 'b'; s.jug[1].t = []; 
  let r = M.retirar(s, 'b'); assert.equal(r.turno, 'c'); cuadra(r);
  r = M.retirar({ ...s, turno: 'c' }, 'c'); assert.equal(r.turno, 'a');
  r = M.retirar(s, 'a'); assert.equal(r.turno, 'b');
  const k = M.saltar(s, s.num); assert.equal(k.turno, 'c'); assert.equal(M.saltar(k, s.num), null);
  const f = M.retirar(M.retirar(s, 'a'), 'b'); assert.deepEqual([f.fase, f.motivo, f.gana], ['fin', 'gente', 'c']);
});

test('reconexión: el mismo nombre recupera mano, mesa y turno; alguien nuevo entra a mitad', () => {
  const s = armar([[J(0), P(1), S(1)]], [[J(1)], []]);
  const r = M.entrar(s, 'z', 'a', ['b']); assert.equal(r.turno, 'z'); assert.deepEqual(M.jugador(r, 'z').m, s.jug[0].m); assert.equal(r.jug.length, 2);
  const n = M.entrar(s, 'z', 'Zoe', ['a', 'b']); assert.equal(n.jug[2].m.length, 3); assert.equal(n.turno, 'a'); cuadra(n);
  assert.equal(M.entrar(s, 'a', 'A', []), null);
});

test('partidas al azar completas: siempre cuadran las 68 cartas y terminan', () => {
  const vistos = new Set(); let turnos = 0;
  for (let p = 0; p < 300; p++) {
    const azar = semilla(p + 1), de = a => a[Math.floor(azar() * a.length)];
    let s = M.iniciar(sala(2 + p % 5), azar), n = 0;
    while (s.fase === 'jugar') {
      assert.ok(++n < 3000, `partida ${p} no termina`);
      const id = s.turno, m = M.jugador(s, id).m, si = m.filter(c => M.sePuede(s, id, c));
      let r;
      if (si.length) {
        const c = de(si), metas = [];
        while (!M.completa(s, id, c, metas) || (M.carta(c).esp === 'pasar' && M.destinos(s, id, c, metas).length)) metas.push(de(M.destinos(s, id, c, metas)));
        r = M.jugar(s, id, c, metas, azar);
      } else r = M.cambiar(s, id, m, azar);
      assert.ok(r); s = r; cuadra(s); vistos.add(s.log[0].q);
      for (const j of s.jug) { const cs = j.t.map(g => M.carta(g.c).color); assert.equal(new Set(cs).size, cs.length); }
      for (const yo of [...IDS, null]) assert.ok(M.contar(s.log[0], yo) && !/undefined/.test(M.contar(s.log[0], yo)));
    }
    turnos += n; assert.ok(M.sanos(M.jugador(s, s.gana)) >= 4); assert.ok(JSON.stringify(s).length < 60000);
  }
  for (const q of ['pone', 'dana', 'saca', 'gasta', 'arregla', 'protege', 'enfunda', 'robo', 'cambio', 'puesto', 'pasar', 'bano']) assert.ok(vistos.has(q), q);
});

test('se cuenta bien desde cada celular', () => {
  const s = armar([[P(0)]], [[], [J(0)], []]), v = M.jugar(s, 'a', P(0), [{ id: 'b', c: J(0) }]).log[0];
  assert.deepEqual(['a', 'b', 'c'].map(x => M.contar(v, x)), ['Le dañaste La Isla a B', 'A te dañó La Isla', 'A le dañó La Isla a B']);
  assert.deepEqual(['a', 'b', 'c'].map(x => M.meToca(v, x)), [false, true, false]);
});

test('la página usa la misma versión que sw.js y sus módulos se guardan', () => {
  const leer = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), sw = leer('sw.js'), v = sw.match(/APP_VERSION = '([\d.]+)'/)[1];
  for (const p of ['mesa/index.html', 'js/mesa.js']) {
    const usos = [...leer(p).matchAll(/["']\.{1,2}\/((?:js\/)?[a-z]+\.js)\?v=([\d.]+)["']/g)];
    assert.ok(usos.length, p);
    for (const [, m, ver] of usos) { assert.equal(ver, v, `${p}: ${m}`); assert.ok(sw.includes(`js/${m.replace(/^js\//, '')}\${V}`), m); }
  }
});
