// ==================== DESHACER AL BORRAR ====================
// Devuelve lo borrado al estado ACTUAL (no reemplaza el estado por una copia vieja), así no se
// pierde lo que otro teléfono haya anotado entre el borrado y el "Deshacer".
// Módulo puro (sin Firebase ni DOM), se prueba en tests/undo.test.js.
//
// `rec` es lo que se guarda al borrar:
//   {kind:'games', items, archived}    partidas (una, o todas al reiniciar); archived = cuántos torneos archivados había
//   (started = si había torneo en curso)
//   {kind:'tournament', items, fields, archived}   torneo cancelado: partidas y datos del torneo en curso
//   {kind:'player', name, index, photo}
//   {kind:'catalog', item, index}
//   {kind:'quote', name, text, index}

import { encodeKey, normalizeList } from './sync.js';

const insertAt = (list, index, item) => [...list.slice(0, index), item, ...list.slice(index)];
const fail = error => ({ ok: false, error });

// Modifica `state` y devuelve {ok:true} o {ok:false, error}.
export function undoDelete(state, rec) {
  if (!state || !rec) return fail('No hay nada para deshacer');

  if (rec.kind === 'tournament' && (state._tournamentStarted || (state.games || []).length)) {
    return fail('Ya empezó otro torneo');
  }

  if (rec.kind === 'games' || rec.kind === 'tournament') {
    // Si el torneo ya se cerró, la partida caería en el torneo siguiente
    if ((state.archive || []).length !== rec.archived || (rec.started && !state._tournamentStarted)) return fail('El torneo ya se cerró');
    const games = state.games || [];
    const have = new Set(games.map(g => g._key).filter(Boolean));
    const back = rec.items.filter(g => !g._key || !have.has(g._key));
    // Cada partida vuelve con su misma clave, que es la que define el orden
    const keyed = [...games, ...back].filter(g => g._key);
    const rest = [...games, ...back].filter(g => !g._key);
    state.games = [...normalizeList(Object.fromEntries(keyed.map(g => [g._key, g]))), ...rest];
    if (rec.fields) Object.assign(state, rec.fields);
    return { ok: true };
  }

  if (rec.kind === 'player') {
    const players = state.players || [];
    if (!players.includes(rec.name)) state.players = insertAt(players, rec.index, rec.name);
    if (rec.photo && !(state.playerPhotos || {})[rec.name]) {
      state.playerPhotos = { ...(state.playerPhotos || {}), [rec.name]: rec.photo };
    }
    return { ok: true };
  }

  if (rec.kind === 'catalog') {
    const catalog = state.catalog || [];
    if (!catalog.some(g => g.name === rec.item.name)) state.catalog = insertAt(catalog, rec.index, rec.item);
    return { ok: true };
  }

  if (rec.kind === 'quote') {
    const k = encodeKey(rec.name);
    const list = Object.values((state.quotes || {})[k] || []);
    if (!list.includes(rec.text)) state.quotes = { ...(state.quotes || {}), [k]: insertAt(list, rec.index, rec.text) };
    return { ok: true };
  }

  return fail('No se puede deshacer');
}
