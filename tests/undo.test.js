import { test } from 'node:test';
import assert from 'node:assert/strict';
import { undoDelete } from '../js/undo.js';
import { computeUpdates, encodeKey } from '../js/sync.js';

const g = (_key, name) => ({ _key, name, positions: ['Ana'] });
const noKey = () => { throw new Error('no debería crear claves nuevas'); };

test('una partida vuelve con su clave y en su lugar, sin tocar lo que otro anotó', () => {
  const state = { games: [g('-a', 'Catan'), g('-c', 'Risk'), g('-d', 'nueva de otro')], archive: [] };
  const before = structuredClone(state);
  assert.ok(undoDelete(state, { kind: 'games', items: [g('-b', 'Clue')], archived: 0 }).ok);
  assert.deepEqual(state.games.map(x => x._key), ['-a', '-b', '-c', '-d']);
  // Solo se escribe la partida recuperada
  assert.deepEqual(Object.keys(computeUpdates(before, state, noKey)), ['torneo_v2/games/-b']);
});

test('claves viejas numéricas conservan el orden', () => {
  const state = { games: [g('2', 'x'), g('10', 'y'), g('-a', 'z')], archive: [] };
  undoDelete(state, { kind: 'games', items: [g('3', 'w')], archived: 0 });
  assert.deepEqual(state.games.map(x => x._key), ['2', '3', '10', '-a']);
});

test('reiniciar: vuelven todas las partidas y no se duplican al deshacer dos veces', () => {
  const state = { games: [], archive: [] };
  const rec = { kind: 'games', items: [g('-a', 'x'), g('-b', 'y')], archived: 0 };
  undoDelete(state, rec); undoDelete(state, rec);
  assert.deepEqual(state.games.map(x => x._key), ['-a', '-b']);
});

test('si el torneo ya se cerró, la partida no cae en el siguiente', () => {
  const state = { games: [], archive: [{ name: 'T1' }] };
  assert.equal(undoDelete(state, { kind: 'games', items: [g('-a', 'x')], archived: 0 }).ok, false);
  assert.deepEqual(state.games, []);
});

test('jugador: vuelve a su puesto con su foto, sin duplicarse ni pisar una foto nueva', () => {
  const state = { players: ['Ana', 'Caro'], playerPhotos: {} };
  const rec = { kind: 'player', name: 'Beto', index: 1, photo: 'data:1' };
  undoDelete(state, rec);
  assert.deepEqual(state.players, ['Ana', 'Beto', 'Caro']);
  assert.equal(state.playerPhotos.Beto, 'data:1');
  state.playerPhotos.Beto = 'data:2';
  undoDelete(state, rec);
  assert.deepEqual(state.players, ['Ana', 'Beto', 'Caro']);
  assert.equal(state.playerPhotos.Beto, 'data:2');
});

test('juego del catálogo y frase vuelven a su lugar', () => {
  const state = { catalog: [{ name: 'Catan' }, { name: 'Risk' }], quotes: {} };
  undoDelete(state, { kind: 'catalog', item: { name: 'Uno', emoji: '🃏' }, index: 1 });
  assert.deepEqual(state.catalog.map(c => c.name), ['Catan', 'Uno', 'Risk']);
  undoDelete(state, { kind: 'quote', name: 'José P.', text: 'hola', index: 0 });
  assert.deepEqual(state.quotes[encodeKey('José P.')], ['hola']);
  undoDelete(state, { kind: 'quote', name: 'José P.', text: 'antes', index: 0 });
  assert.deepEqual(state.quotes[encodeKey('José P.')], ['antes', 'hola']);
});

test('torneo cancelado: vuelve completo, salvo que ya haya empezado otro', () => {
  const fields = { _tournamentStarted: true, activePlayers: ['Ana', 'Beto'], host: 'Ana', bathroom: { Ana: 2 }, tableGames: null };
  const rec = { kind: 'tournament', items: [g('-a', 'x')], fields, archived: 0 };
  const state = { games: [], archive: [] };
  assert.ok(undoDelete(state, rec).ok);
  assert.deepEqual(state.games.map(x => x._key), ['-a']);
  assert.deepEqual(state.activePlayers, ['Ana', 'Beto']);
  assert.equal(state.host, 'Ana');
  const other = { games: [], archive: [], _tournamentStarted: true, activePlayers: ['Caro'] };
  assert.equal(undoDelete(other, rec).ok, false);
  assert.deepEqual(other.activePlayers, ['Caro']);
});

test('si otro teléfono canceló el torneo, la partida borrada no revive sola', () => {
  const state = { games: [], archive: [], _tournamentStarted: false };
  assert.equal(undoDelete(state, { kind: 'games', items: [g('-a', 'x')], archived: 0, started: true }).ok, false);
});
