import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../js/revancha.js';

const semilla = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
const todas = [...Array(R.TOTAL).keys()];
const busca = (f, v = 0) => todas.filter(c => Object.entries(f).every(([k, x]) => R.carta(c)[k] === x))[v];
const mesa = ps => R.iniciar(ps.reduce((s, p) => R.entrar(s, 'j' + p, p), R.nueva()), semilla(5));
const cuadra = s => assert.deepEqual([...s.mazo, ...s.pila, ...s.jug.flatMap(j => [...j.m, ...j.o])].sort((a, b) => a - b), todas);
// Turno listo para jugar: anfitrión el primero de la lista, con ese atributo y esas manos
function armar(ps, atr, manos = {}) {
  const s = mesa(ps);
  s.orden = ps.map(p => 'j' + p); s.fase = 'juega'; s.atr = atr;
  s.jug.forEach(j => { j.m = manos[j.p] || []; });
  const usadas = s.jug.flatMap(j => j.m);
  s.mazo = todas.filter(c => !usadas.includes(c)); s.pila = [];
  return s;
}
const todos = (s, jugadas) => Object.entries(jugadas).reduce((x, [p, l]) => { const n = R.jugar(x, 'j' + p, l, x.num, semilla(3)); assert.ok(n, 'jugada inválida de ' + p); return n; }, s);
const fila = (s, p) => s.res.filas.find(f => f.id === 'j' + p);
const S = (n, v) => busca({ tipo: 'suma', n }, v);

test('cada personaje suma 33 y tiene el único 10 en un atributo distinto', () => {
  for (const p of R.PERSONAJES) { assert.equal(p.at.reduce((a, b) => a + b), 33); assert.equal(p.at.filter(x => x === 10).length, 1); }
  assert.equal(new Set(R.PERSONAJES.map(p => p.at.indexOf(10))).size, 6);
});

test('sala: un personaje por persona, y se recupera el puesto de quien se desconectó', () => {
  let s = R.entrar(R.nueva(), 'a', 0);
  assert.equal(R.entrar(s, 'b', 0, ['a']), null);
  s = R.entrar(s, 'b', 1, ['a']);
  s = R.entrar(s, 'a', 2, ['a', 'b']);
  assert.equal(R.jugador(s, 'a').p, 2);
  s = R.iniciar(s, semilla(2));
  assert.equal(R.entrar(s, 'c', 5, ['a', 'b']), null);
  const conBot = R.entrar(R.agregarBot(R.entrar(R.nueva(), 'a', 0), 3), 'a', 3, ['a']);
  assert.deepEqual(conBot.jug.map(j => [j.p, j.bot]), [[3, false], [0, true]]);
  const r = R.entrar(s, 'c', 2, ['b']);
  assert.equal(r.jug.length, 2); assert.ok(r.orden.includes('c') && !r.orden.includes('a'));
});

test('el anfitrión no repite atributo y nadie más puede elegir', () => {
  const s = mesa([0, 1, 2]), a = R.anfitrion(s), otro = s.jug.find(j => j.id !== a).id;
  assert.equal(R.elegir(s, otro, 1), null);
  const e = R.elegir(s, a, 1);
  assert.equal(e.fase, 'juega'); assert.deepEqual(R.jugador(e, a).usados, [1]);
  e.fase = 'elige'; assert.equal(R.elegir(e, a, 1), null);
});

test('gana el total más alto: 2 puntos y 1; quien pasa roba y no suma', () => {
  const s = todos(armar([0, 1, 2], 2, { 1: [S(6), S(4)], 2: [S(2)] }), { 0: {}, 1: { cartas: [{ c: S(6) }, { c: S(4) }] }, 2: { pasa: true } });
  assert.equal(s.fase, 'revela');
  assert.deepEqual([fila(s, 1).total, fila(s, 1).pts, fila(s, 0).total, fila(s, 0).pts, fila(s, 2).pts], [14, 2, 10, 1, 0]);
  assert.equal(R.jugador(s, 'j2').m.length, 2);
  cuadra(s);
});

test('en un empate gana quien tiene menos en su carta', () => {
  const s = todos(armar([0, 1], 0, { 0: [S(2)], 1: [S(2, 1)] }), { 0: { cartas: [{ c: S(2) }] }, 1: { cartas: [{ c: S(2, 1) }] } });
  assert.deepEqual(s.res.filas.map(f => f.pts), [2, 2]); // 5 y 5: empate total
  const t = todos(armar([0, 1], 3, { 1: [S(4)], 0: [] }), { 0: {}, 1: { cartas: [{ c: S(4) }] } });
  assert.equal(t.res.filas[0].id, 'j1');
  const u = armar([2, 5], 4, { 2: [S(2)] }); // 4+2 contra 6, sin estreno
  u.vistos = [4];
  assert.equal(todos(u, { 2: { cartas: [{ c: S(2) }] }, 5: {} }).res.filas[0].id, 'j2');
});

test('estreno: +3 la primera vez de cada atributo en la ronda, y vuelve en la siguiente', () => {
  const s = armar([5, 0], 1);
  assert.equal(R.base(s, R.jugador(s, 'j5'), 1), 6);
  const t = todos(s, { 5: {}, 0: {} });
  assert.equal(R.base(t, R.jugador(t, 'j5'), 1), 3);
  t.i = R.turnosRonda(t) - 1;
  const u = R.seguir(t, t.num, semilla(1));
  assert.equal(u.ronda, 2); assert.equal(R.base(u, R.jugador(u, 'j5'), 1), 6);
});

test('habilidades: alianza, veneno, reglas y espere', () => {
  let s = todos(armar([0, 1, 3], 4), { 0: { hab: true, a: 'j1' }, 1: {}, 3: {} });
  assert.equal(fila(s, 0).total, 12); assert.equal(s.res.filas[0].id, 'j0');
  s = todos(armar([1, 3], 0), { 1: { hab: true, a: 'j3' }, 3: {} });
  assert.deepEqual([fila(s, 1).total, fila(s, 3).total], [9, 6]);
  s = todos(armar([2, 3], 0, { 3: [S(6), S(4)] }), { 2: { hab: true, a: 'j3' }, 3: { cartas: [{ c: S(6) }, { c: S(4) }] } });
  assert.deepEqual([fila(s, 2).total, fila(s, 3).total], [7, 10]);
  assert.ok(R.jugador(s, 'j2').m.includes(S(6))); cuadra(s);
  const e = armar([3, 1], 5);
  assert.equal(R.jugar(e, 'j3', { hab: true, atr: 2 }, e.num), null); // no es vecino
  s = todos(e, { 3: { hab: true, atr: 0 }, 1: {} });
  assert.equal(s.res.atr, 0); assert.equal(fila(s, 3).total, 10);
  assert.ok(R.jugador(s, 'j3').hab);
});

test('memoria: recupera una usada que no sea +6, roba otra, una vez por ronda', () => {
  const s = armar([4, 0], 0);
  s.mazo = s.mazo.filter(c => c !== S(6) && c !== S(4)); s.pila = [S(6), S(4)];
  assert.equal(R.recuperar(s, 'j4', S(6), s.num), null);
  const e = R.recuperar(s, 'j4', S(4), s.num);
  assert.equal(R.jugador(e, 'j4').m.length, 2); cuadra(e);
  assert.equal(R.recuperar(e, 'j4', S(4), e.num), null);
});

test('trampas, acciones y objetos', () => {
  const an = busca({ tipo: 'anula' }), cz = busca({ tipo: 'cambiazo' }), ob = busca({ tipo: 'objeto', atr: 0 }), qu = busca({ tipo: 'quita' }), ro = busca({ tipo: 'robo' }), d = busca({ tipo: 'doble' });
  let s = todos(armar([0, 1], 0, { 0: [an], 1: [S(6), S(2)] }), { 0: { cartas: [{ c: an, a: 'j1' }] }, 1: { cartas: [{ c: S(6) }, { c: S(2) }] } });
  assert.equal(fila(s, 1).total, 7); cuadra(s);
  s = todos(armar([0, 3], 0, { 0: [cz] }), { 0: { cartas: [{ c: cz, a: 'j3' }] }, 3: {} });
  assert.deepEqual([fila(s, 0).total, fila(s, 3).total], [10, 5]);
  s = todos(armar([0, 1], 0, { 0: [ob, d] }), { 0: { cartas: [{ c: ob }, { c: d }] }, 1: {} });
  assert.equal(fila(s, 0).total, 7); assert.equal(fila(s, 0).pts, 4); assert.deepEqual(R.jugador(s, 'j0').o, [ob]); cuadra(s);
  const e = armar([0, 1], 0, { 1: [qu, ro], 0: [S(2)] }); R.jugador(e, 'j0').o = [ob]; e.mazo = e.mazo.filter(c => c !== ob);
  s = todos(e, { 0: {}, 1: { cartas: [{ c: qu, a: 'j0' }, { c: ro, a: 'j0' }] } });
  assert.deepEqual(R.jugador(s, 'j1').o, [ob]); assert.ok(R.jugador(s, 'j1').m.includes(S(2))); cuadra(s);
});

test('se rechazan jugadas inválidas y dobles toques', () => {
  const an = busca({ tipo: 'anula' }), s = armar([0, 1, 2], 0, { 0: [an, S(2), S(4)] });
  const no = l => assert.equal(R.jugar(s, 'j0', l, s.num), null);
  no({ cartas: [{ c: S(6) }] }); no({ cartas: [{ c: an }] }); no({ cartas: [{ c: an, a: 'j0' }] }); no({ cartas: [{ c: S(2) }, { c: S(2) }] });
  no({ cartas: [{ c: an, a: 'j1' }, { c: S(2) }, { c: S(4) }] }); no({ hab: true });
  assert.equal(R.jugar(s, 'j0', {}, s.num + 1), null);
  const e = R.jugar(s, 'j0', {}, s.num);
  assert.equal(R.jugar(e, 'j0', {}, e.num), null);
  assert.ok(R.jugar(R.deshacer(e, 'j0', e.num), 'j0', { pasa: true }, e.num));
});

test('con 2 a 6 personas la partida termina y no se pierde ninguna carta', () => {
  for (let n = 2; n <= 6; n++) for (let k = 1; k <= 15; k++) {
    const az = semilla(n * 100 + k);
    let s = R.nueva(); for (let p = 0; p < n; p++) s = R.agregarBot(s, p);
    s = R.iniciar(s, az); let t = 0;
    while (s.fase !== 'fin') { cuadra(s); assert.ok(s.jug.every(j => j.m.length <= R.AJUSTES.tope + 2)); s = R.seguir(s, s.num, az); assert.ok(++t < 60); }
    assert.equal(t, 3 * (n < 4 ? 2 * n : n)); assert.ok(s.ganan.length); assert.ok(JSON.stringify(s).length < 60000);
  }
});

test('si alguien se va o se queda sin señal, la partida sigue', () => {
  let s = mesa([0, 1, 2]);
  const a = R.anfitrion(s);
  s = R.apurar(s, s.num, [a], semilla(4)); assert.equal(s.fase, 'juega');
  s = R.retirar(s, a); assert.equal(s.jug.filter(j => j.bot).length, 1);
  s = R.apurar(s, s.num, s.jug.filter(j => !j.bot).map(j => j.id), semilla(4)); assert.equal(s.fase, 'revela'); cuadra(s);
});

test('ningún personaje queda imposible ni imbatible', () => {
  const az = semilla(21), g = Array(6).fill(0), N = 400;
  for (let k = 0; k < N; k++) { let s = R.nueva(); for (let p = 0; p < 6; p++) s = R.agregarBot(s, p); s = R.iniciar(s, az); while (s.fase !== 'fin') s = R.seguir(s, s.num, az); s.ganan.forEach(id => { g[R.jugador(s, id).p] += 1 / s.ganan.length / N; }); }
  g.forEach((x, p) => assert.ok(x > .08 && x < .3, `personaje ${p}: ${x.toFixed(2)}`));
});

test('los retratos y nombres solo están cifrados', () => {
  const html = readFileSync(new URL('../revancha/index.html', import.meta.url), 'utf8');
  assert.ok(!/data:image\/(webp|png|jpe?g)/.test(html));
  assert.ok(readFileSync(new URL('../revancha/datos.bin', import.meta.url)).length > 100000);
});

test('de a dos solo puntúa quien gana el turno, y la salida se empareja', () => {
  for (const ps of [[0, 4], [1, 3], [2, 5]]) {
    let s = R.nueva(); for (const p of ps) s = R.agregarBot(s, p);
    const v = s.jug.map(j => R.ventaja(s, j).pts);
    assert.equal(Math.min(...v), 0);
    s = R.iniciar(s, semilla(3));
    while (s.fase !== 'revela') s = R.seguir(s, s.num, semilla(3));
    assert.ok(s.res.filas.filter(f => f.lugar === 2).every(f => f.pts === 0));
  }
  let s = R.nueva(); for (const p of [0, 1, 2, 3, 4, 5]) s = R.agregarBot(s, p);
  assert.ok(s.jug.every(j => R.ventaja(s, j).cartas === 0 && R.ventaja(s, j).pts === 0));
});
