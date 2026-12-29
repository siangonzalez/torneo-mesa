import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newGame, readGame, statOf, applySetup, isRecent, RESUME_MS, groupPick, charge } from '../js/padentro.js';

const setup = (players, mode = 's', custom = []) => ({ players, mode, custom });
function game(players, turn, o) {
  const g = newGame(setup(players), [{ t: 'reto', x: 'a' }]);
  g.turn = turn;
  g.cur = { c: { t: 'reto' }, j: players[turn], o, html: 'x' };
  return g;
}

test('la partida guardada vuelve igual', () => {
  const g = game(['Ana', 'Beto', 'Caro'], 1, 'Ana');
  statOf(g, 'Beto').pay = 5;
  assert.deepEqual(readGame(JSON.stringify(g)), g);
});

test('sin partida o con datos dañados no se retoma nada', () => {
  for (const t of [null, '', '{', 'null', '{}', '{"players":["a","b","c"],"deck":[]}']) assert.equal(readGame(t), null);
  const g = game(['Ana', 'Beto', 'Caro'], 1, 'Ana');
  assert.equal(readGame(JSON.stringify({ ...g, turn: 7 })), null);
});

test('solo se retoma sola si es reciente', () => {
  assert.equal(isRecent({ at: 1000 }, 1000 + RESUME_MS - 1), true);
  assert.equal(isRecent({ at: 1000 }, 1000 + RESUME_MS), false);
});

test('sin cambios sigue la misma carta y el mismo turno', () => {
  const g = game(['Ana', 'Beto', 'Caro'], 1, 'Ana');
  assert.deepEqual(applySetup(g, setup(['Ana', 'Beto', 'Caro'])), { deck: false, card: false });
  assert.equal(g.turn, 1);
});

test('quitar a otro jugador conserva turno y marcador de los demás', () => {
  const g = game(['Ana', 'Beto', 'Caro', 'Dani'], 2, 'Dani');
  statOf(g, 'Caro').ok = 3;
  assert.deepEqual(applySetup(g, setup(['Beto', 'Caro', 'Dani', 'Eli'])), { deck: false, card: false });
  assert.equal(g.players[g.turn], 'Caro');
  assert.equal(statOf(g, 'Caro').ok, 3);
  assert.equal(statOf(g, 'Eli').ok, 0);
});

test('si sale quien tenía el turno, sigue el próximo', () => {
  const next = g => g.players[(g.turn + 1) % g.players.length];
  let g = game(['Ana', 'Beto', 'Caro', 'Dani'], 1, 'Ana');
  assert.equal(applySetup(g, setup(['Ana', 'Caro', 'Dani'])).card, true);
  assert.equal(next(g), 'Caro');
  g = game(['Ana', 'Beto', 'Caro', 'Dani'], 3, 'Ana');
  applySetup(g, setup(['Ana', 'Beto', 'Caro']));
  assert.equal(next(g), 'Ana');
});

test('cambiar de modo saca otra carta para la misma persona; un reto propio solo rehace la baraja', () => {
  const g = game(['Ana', 'Beto', 'Caro'], 2, 'Ana');
  assert.deepEqual(applySetup(g, setup(['Ana', 'Beto', 'Caro'], 'z')), { deck: true, card: true });
  assert.equal(g.players[g.turn + 1], 'Caro');
  const h = game(['Ana', 'Beto', 'Caro'], 2, 'Ana');
  assert.deepEqual(applySetup(h, setup(['Ana', 'Beto', 'Caro'], 's', [{ x: 'hola', l: 's' }])), { deck: true, card: false });
});

test('pa-dentro usa la misma versión que sw.js', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const v = read('sw.js').match(/APP_VERSION = '([\d.]+)'/)[1];
  assert.match(read('pa-dentro/index.html'), new RegExp(`padentro\\.js\\?v=${v.replaceAll('.', '\\.')}"`));
  assert.ok(read('sw.js').includes('js/padentro.js${V}'));
});

test('cartas de grupo: a quién se puede marcar', () => {
  const P = ['Ana', 'Beto', 'Caro'];
  assert.deepEqual(groupPick({ t: 'nunca', x: 'Yo nunca…' }, P, 'Ana', 'Beto'), { names: P, picked: [], single: false });
  assert.deepEqual(groupPick({ t: 'todos', x: '¡Brindis! Todos toman.' }, P, 'Ana', 'Beto').picked, P);
  assert.deepEqual(groupPick({ t: 'todos', x: 'Toman todos los que tengan mascota.' }, P, 'Ana', 'Beto').picked, []);
  assert.deepEqual(groupPick({ t: 'duelo', x: '' }, P, 'Caro', 'Beto'), { names: ['Caro', 'Beto'], picked: [], single: true });
  for (const t of ['reto', 'regla', 'comodin']) assert.equal(groupPick({ t, x: '' }, P, 'Ana', 'Beto'), null);
});

test('charge suma a cada uno y avisa a quién le toca agua', () => {
  const g = game(['Ana', 'Beto', 'Caro'], 0, 'Beto');
  statOf(g, 'Ana').pay = 7; statOf(g, 'Beto').pay = 8;
  assert.deepEqual(charge(g, ['Ana', 'Beto'], 2), [{ name: 'Ana', pay: 9 }]);
  assert.equal(statOf(g, 'Beto').pay, 10);
  assert.equal(statOf(g, 'Caro').pay, 0);
  g.mode = 'z';
  assert.deepEqual(charge(g, ['Ana'], 2), []);
  assert.deepEqual([statOf(g, 'Ana').cas, statOf(g, 'Ana').pay], [1, 9]);
});
