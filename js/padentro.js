// ==================== PA' DENTRO: PARTIDA GUARDADA ====================
// Estado de una partida del juego de retos (pa-dentro/index.html): marcador por jugador, turno y
// lo necesario para seguirla después de cerrar la app o de cambiar jugadores o modo.
// Módulo puro (sin DOM), se prueba en tests/padentro.test.js.
//
// Partida: {players, mode, own, turn, deck, rules, stats, cur, banner, at}
//   stats = {'$'+nombre: {ok, pay, cas, wild}}: por nombre, para que quitar a alguien no corra el
//   marcador de los demás. pay = tragos, cas = castigos (modo sin alcohol).

export const RESUME_MS = 12 * 60 * 60 * 1000; // hasta 12 h después, la partida se retoma sola

const key = name => '$' + name;
const ownKey = custom => JSON.stringify(custom || []);

export function statOf(game, name) {
  return game.stats[key(name)] || (game.stats[key(name)] = { ok: 0, pay: 0, cas: 0, wild: 0 });
}

export function newGame({ players, mode, custom }, deck) {
  return { players: players.slice(), mode, own: ownKey(custom), turn: -1, deck, rules: [], stats: {}, cur: null, banner: '' };
}

// Lee lo guardado. Devuelve null si no hay partida o si está dañada.
export function readGame(text) {
  try {
    const g = JSON.parse(text);
    const ok = g && Array.isArray(g.players) && g.players.length >= 3 && Array.isArray(g.deck) && Array.isArray(g.rules)
      && g.stats && typeof g.stats === 'object' && Number.isInteger(g.turn) && g.turn >= 0 && g.turn < g.players.length
      && g.cur && g.cur.c && typeof g.cur.c.t === 'string' && typeof g.cur.html === 'string';
    return ok ? g : null;
  } catch { return null; }
}

export const isRecent = (game, now) => now - (game.at || 0) < RESUME_MS;

// Aplica a la partida los cambios de jugadores, modo o retos propios sin perder el marcador.
// Devuelve {deck: hay que armar otra baraja, card: hay que sacar otra carta}. Si hay que sacar
// carta, `turn` queda justo antes de quien le toca.
export function applySetup(game, { players, mode, custom }) {
  const modeChanged = game.mode !== mode;
  const deck = modeChanged || game.own !== ownKey(custom);
  const { j, o } = game.cur;
  const jIn = players.includes(j);
  const card = modeChanged || !jIn || !players.includes(o);

  let who = j;
  if (!jIn) {
    // Salió quien tenía el turno: sigue el próximo que quede, en el orden que llevaban
    const order = [...game.players.slice(game.turn + 1), ...game.players.slice(0, game.turn)];
    who = order.find(p => players.includes(p)) || players[0];
  }
  game.turn = players.indexOf(who) - (card ? 1 : 0);
  game.players = players.slice();
  game.mode = mode;
  game.own = ownKey(custom);
  return { deck, card };
}

// ---------- Cartas de grupo: quién toma ----------
const GROUP = ['nunca', 'probable', 'todos', 'duelo', 'prefieres'];
export const WATER_EVERY = 8; // cada tantos tragos toca un vaso de agua

// Nombres que se pueden marcar en una carta y los que vienen marcados. null si no es de grupo.
// En un duelo solo aparecen los dos que se enfrentan y pierde uno solo (single).
export function groupPick(card, players, j, o) {
  if (!GROUP.includes(card.t)) return null;
  if (card.t === 'duelo') return { names: [j, o], picked: [], single: true };
  return { names: players.slice(), picked: /todos toman/i.test(card.x) ? players.slice() : [], single: false };
}

// Suma los tragos (o un castigo, en modo sin alcohol) a cada nombre.
// Devuelve a quiénes les toca un vaso de agua: [{name, pay}].
export function charge(game, names, n) {
  const water = [];
  names.forEach(name => {
    const s = statOf(game, name);
    if (game.mode === 'z') { s.cas++; return; }
    const before = Math.floor(s.pay / WATER_EVERY);
    s.pay += n;
    if (Math.floor(s.pay / WATER_EVERY) > before) water.push({ name, pay: s.pay });
  });
  return water;
}
