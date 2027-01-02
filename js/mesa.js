// ==================== LA MESA PERFECTA: reglas ====================
// Módulo puro (sin pantalla ni Firebase). Cada acción recibe el estado y devuelve uno nuevo, o null
// si no aplica (doble toque, no es tu turno, jugada inválida). Se usan con sala.actuar().
//
// Estado: fase 'sala' → 'jugar' → 'fin'.
//   jug: [{id, n: nombre, v: partidas ganadas, m: mano, t: mesa}] en orden de turno;
//   t: [{c: carta del juego, x: cartas encima}] — x vacío = sano; un problema = dañado; una
//   solución = protegido; dos soluciones = enfundado (nadie lo toca);
//   turno: id de quien juega; num: cuenta de turnos; mazo / pila: por robar y botadas;
//   log: lo último que pasó, lo más nuevo primero (ver `contar`).
// Las cartas son números de 0 a 67 (ver `carta`). Una «meta» es lo que se toca para jugar una
// carta: {id, c} = el juego c de esa persona; {id} = la mesa completa de esa persona.
import { JUEGOS, ESPECIALES } from './mesacartas.js?v=3.22.0';

export const MANO = 3, MINIMO = 2, MAXIMO = 6, COMODIN = 4, PARA_GANAR = 4;
const CUANTOS = { cambio: 3, robo: 3, pasar: 2, bano: 1, puesto: 1 }, LOG = 15;

const grupo = (tipo, cuantas) => cuantas.flatMap((n, color) => Array.from({ length: n }, (_, v) => ({ tipo, color, v })));
const MAZO = [
  ...grupo('juego', [5, 5, 5, 5, 1]), ...grupo('problema', [4, 4, 4, 4, 1]), ...grupo('solucion', [4, 4, 4, 4, 4]),
  ...Object.entries(CUANTOS).flatMap(([esp, n]) => Array.from({ length: n }, () => ({ tipo: 'especial', esp }))),
];
export const TOTAL = MAZO.length;
export const carta = c => MAZO[c];
export function titulo(c) {
  const k = carta(c);
  return k.tipo === 'especial' ? ESPECIALES[k.esp].nombre : k.tipo === 'juego' ? JUEGOS[k.color].nombre
    : JUEGOS[k.color][k.tipo === 'problema' ? 'problemas' : 'soluciones'][k.v];
}

const color = c => carta(c).color;
export function estadoDe(g) {
  if (!g.x.length) return 'sano';
  return carta(g.x[0]).tipo === 'problema' ? 'danado' : g.x.length > 1 ? 'enfundado' : 'protegido';
}
// Manda el color del juego: le sirve lo de su color y lo comodín; al Juego prestado le sirve todo.
const sirve = (c, g) => color(c) === COMODIN || color(g.c) === COMODIN || color(c) === color(g.c);
const tiene = (j, col, menos) => j.t.some(g => g.c !== menos && color(g.c) === col);

export const jugador = (s, id) => s.jug.find(j => j.id === id);
export const sanos = j => j.t.filter(g => estadoDe(g) !== 'danado').length;
const copia = s => structuredClone(s);

export const nueva = () => ({ fase: 'sala', num: 0, jug: [], turno: null, mazo: [], pila: [], gana: null, motivo: null, log: [] });

function barajar(lista, azar) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Completa la mano; si se acaba el mazo, se barajan las cartas botadas.
function rellenar(e, j, azar) {
  while (j.m.length < MANO) {
    if (!e.mazo.length) { e.mazo = barajar(e.pila, azar); e.pila = []; }
    if (!e.mazo.length) return;
    j.m.push(e.mazo.pop());
  }
}
const anotar = (e, ev) => { e.log.unshift({ k: (e.log[0]?.k || 0) + 1, ...ev }); e.log.length = Math.min(e.log.length, LOG); };
const quien = j => ({ id: j.id, n: j.n });
const botarJuego = (e, j, g) => { e.pila.push(g.c, ...g.x); j.t = j.t.filter(x => x !== g); };

// ---------- Entrar, salir, empezar ----------
// Si el nombre es de alguien que se desconectó, recupera su puesto; si es de alguien presente, se
// le agrega un número.
export function entrar(s, id, nombre, presentes = [], azar = Math.random) {
  if (!nombre) return null;
  const e = copia(s), igual = n => n.toLocaleLowerCase('es'), ya = jugador(e, id);
  if (ya) return null;
  const previo = e.jug.find(j => igual(j.n) === igual(nombre) && !presentes.includes(j.id));
  if (previo) {
    const viejo = previo.id;
    previo.id = id;
    if (e.turno === viejo) e.turno = id;
    if (e.gana === viejo) e.gana = id;
    e.log.forEach(v => { for (const p of [v.de, v.a, v.b]) if (p?.id === viejo) p.id = id; });
    return e;
  }
  if (e.jug.length >= MAXIMO || (e.fase === 'jugar' && e.mazo.length + e.pila.length < MANO)) return null;
  let n = nombre;
  for (let k = 2; e.jug.some(j => igual(j.n) === igual(n)); k++) n = `${nombre} ${k}`;
  const j = { id, n, v: 0, m: [], t: [] };
  if (e.fase === 'jugar') { rellenar(e, j, azar); anotar(e, { q: 'entra', de: quien(j) }); }
  e.jug.push(j);
  return e;
}

export function iniciar(s, azar = Math.random) {
  if (s.fase === 'jugar' || s.jug.length < MINIMO) return null;
  const e = { ...nueva(), fase: 'jugar', num: 1, mazo: barajar([...MAZO.keys()], azar), jug: s.jug.map(j => ({ id: j.id, n: j.n, v: j.v, m: [], t: [] })) };
  e.jug.forEach(j => rellenar(e, j, azar));
  e.turno = e.jug[Math.floor(azar() * e.jug.length)].id;
  return e;
}

function acabar(e, gana, motivo) {
  Object.assign(e, { fase: 'fin', gana: gana?.id ?? null, motivo, turno: null });
  if (gana) gana.v++;
  return e;
}

export function retirar(s, id, azar = Math.random) {
  const i = s.jug.findIndex(j => j.id === id);
  if (i < 0) return null;
  const e = copia(s), [j] = e.jug.splice(i, 1);
  if (e.fase !== 'jugar') return e;
  e.pila.push(...j.m, ...j.t.flatMap(g => [g.c, ...g.x]));
  anotar(e, { q: 'sale', de: quien(j) });
  if (e.jug.length < MINIMO) return acabar(e, e.jug[0], 'gente');
  return e.turno === id ? pasarTurno(e, i, azar) : e;
}

// ---------- Turnos ----------
// Da el turno a partir del puesto i. Quien no tenga ni pueda robar cartas se salta.
function pasarTurno(e, i, azar) {
  for (let k = 0; k < e.jug.length; k++) {
    const j = e.jug[(i + k) % e.jug.length];
    rellenar(e, j, azar);
    if (j.m.length) { e.turno = j.id; e.num++; return e; }
  }
  const max = Math.max(...e.jug.map(sanos)), g = e.jug.filter(j => sanos(j) === max);
  return acabar(e, g.length === 1 ? g[0] : null, 'cartas');
}
const sigue = (e, id, azar) => pasarTurno(e, e.jug.findIndex(j => j.id === id) + 1, azar);

// Salta el turno de alguien que no está. `num` es el turno que veía quien tocó el botón.
export function saltar(s, num, azar = Math.random) {
  if (s.fase !== 'jugar' || s.num !== num) return null;
  const e = copia(s);
  anotar(e, { q: 'salta', de: quien(jugador(e, e.turno)) });
  return sigue(e, e.turno, azar);
}

const enTurno = (s, id) => s.fase === 'jugar' && s.turno === id && !!jugador(s, id);

// Cambiar de 1 a 3 cartas en vez de jugar.
export function cambiar(s, id, cartas, azar = Math.random) {
  if (!enTurno(s, id) || !cartas.length || new Set(cartas).size !== cartas.length || !cartas.every(c => jugador(s, id).m.includes(c))) return null;
  const e = copia(s), yo = jugador(e, id);
  yo.m = yo.m.filter(c => !cartas.includes(c));
  e.pila.push(...cartas);
  rellenar(e, yo, azar);
  anotar(e, { q: 'bota', de: quien(yo), cuantas: cartas.length });
  return sigue(e, id, azar);
}

// ---------- Jugar una carta ----------
const abierto = g => estadoDe(g) !== 'enfundado';
const todos = (s, f) => s.jug.flatMap(j => j.t.filter(g => f(g, j)).map(g => ({ id: j.id, c: g.c })));
const juegoDe = (s, m) => { const j = jugador(s, m.id); return { j, g: j?.t.find(g => g.c === m.c) }; };

// Lo que se puede tocar ahora para la carta c, si ya se tocaron `metas`.
export function destinos(s, id, c, metas = []) {
  const yo = jugador(s, id), k = carta(c), n = metas.length;
  if (k.tipo === 'juego') return n || tiene(yo, k.color) ? [] : [{ id }];
  if (k.tipo === 'problema') return n ? [] : todos(s, (g, j) => j.id !== id && abierto(g) && sirve(c, g));
  if (k.tipo === 'solucion') return n ? [] : todos(s, (g, j) => j.id === id && abierto(g) && sirve(c, g));
  if (k.esp === 'robo') return n ? [] : todos(s, (g, j) => j.id !== id && abierto(g) && !tiene(yo, color(g.c)));
  if (k.esp === 'puesto') return n ? [] : s.jug.filter(j => j.id !== id).map(j => ({ id: j.id }));
  if (k.esp === 'cambio') {
    // Nadie puede quedar con dos juegos del mismo color
    const parejas = m => { const a = juegoDe(s, m); return todos(s, (g, j) => j.id !== m.id && abierto(g) && !tiene(a.j, color(g.c), m.c) && !tiene(j, color(m.c), g.c)); };
    return n > 1 ? [] : n ? parejas(metas[0]) : todos(s, abierto).filter(m => parejas(m).length);
  }
  if (k.esp === 'pasar') {
    const usadas = metas.map(m => m.c), libres = p => todos(s, (g, j) => j.id !== id && !g.x.length && !usadas.includes(g.c) && sirve(p, g));
    if (n % 2) return libres(juegoDe(s, metas[n - 1]).g.x[0]);
    return todos(s, (g, j) => j.id === id && estadoDe(g) === 'danado' && !usadas.includes(g.c) && libres(g.x[0]).length);
  }
  return []; // bano: no se toca nada
}

// ¿Con estas metas ya se puede jugar la carta?
export function completa(s, id, c, metas = []) {
  const { esp } = carta(c), n = metas.length;
  if (esp === 'bano' ? n : esp === 'cambio' ? n !== 2 : esp === 'pasar' ? !n || n % 2 : n !== 1) return false;
  return metas.every((m, i) => destinos(s, id, c, metas.slice(0, i)).some(d => d.id === m.id && d.c === m.c));
}
export const sePuede = (s, id, c) => carta(c).esp === 'bano' || destinos(s, id, c).length > 0;

export function jugar(s, id, c, metas = [], azar = Math.random) {
  if (!enTurno(s, id) || !jugador(s, id).m.includes(c) || !completa(s, id, c, metas)) return null;
  const e = copia(s), yo = jugador(e, id), k = carta(c), ev = { de: quien(yo), c };
  const [A, B] = metas.slice(0, 2).map(m => juegoDe(e, m));
  yo.m = yo.m.filter(x => x !== c);
  let gastada = true;
  if (k.tipo === 'juego') { yo.t.push({ c, x: [] }); gastada = false; Object.assign(ev, { q: 'pone', j: [c] }); }
  else if (k.tipo === 'problema' || k.tipo === 'solucion') {
    const antes = estadoDe(A.g), malo = k.tipo === 'problema';
    Object.assign(ev, { a: quien(A.j), j: [A.g.c] });
    if (malo && antes === 'danado') { botarJuego(e, A.j, A.g); ev.q = 'saca'; }
    else if (malo ? antes === 'protegido' : antes === 'danado') { e.pila.push(...A.g.x); A.g.x = []; ev.q = malo ? 'gasta' : 'arregla'; }
    else { A.g.x.push(c); gastada = false; ev.q = malo ? 'dana' : antes === 'sano' ? 'protege' : 'enfunda'; }
  } else if (k.esp === 'robo') {
    A.j.t = A.j.t.filter(g => g !== A.g); yo.t.push(A.g);
    Object.assign(ev, { q: 'robo', a: quien(A.j), j: [A.g.c] });
  } else if (k.esp === 'cambio') {
    A.j.t[A.j.t.indexOf(A.g)] = B.g; B.j.t[B.j.t.indexOf(B.g)] = A.g;
    Object.assign(ev, { q: 'cambio', a: quien(A.j), b: quien(B.j), j: [A.g.c, B.g.c] });
  } else if (k.esp === 'puesto') {
    [yo.t, A.j.t] = [A.j.t, yo.t];
    Object.assign(ev, { q: 'puesto', a: quien(A.j), j: [...yo.t, ...A.j.t].map(g => g.c) });
  } else if (k.esp === 'pasar') {
    for (let i = 0; i < metas.length; i += 2) {
      const de = juegoDe(e, metas[i]).g, a = juegoDe(e, metas[i + 1]).g;
      a.x = de.x; de.x = [];
    }
    Object.assign(ev, { q: 'pasar', cuantas: metas.length / 2, j: metas.map(m => m.c), ids: [...new Set(metas.filter((_, i) => i % 2).map(m => m.id))] });
  } else ev.q = 'bano';
  if (gastada) e.pila.push(c);
  rellenar(e, yo, azar);
  anotar(e, ev);
  // Un intercambio puede completarle la mesa a otra persona; si son dos, gana quien jugó.
  const gana = [yo, ...e.jug].find(j => sanos(j) >= PARA_GANAR);
  if (gana) return acabar(e, gana, 'mesa');
  if (k.esp === 'bano') {
    // Perder la mano y el turno equivale a cambiarla completa mientras quien jugó repite
    for (const j of e.jug) if (j !== yo) { e.pila.push(...j.m); j.m = []; }
    for (const j of e.jug) rellenar(e, j, azar);
    return pasarTurno(e, e.jug.indexOf(yo), azar);
  }
  return sigue(e, id, azar);
}

// ---------- Contar lo que pasó ----------
// ¿Esta jugada le tocó algo a esta persona? (para avisarle)
export const meToca = (v, yo) => v.de.id !== yo && (v.a?.id === yo || v.b?.id === yo || !!v.ids?.includes(yo) || v.q === 'bano');

export function contar(v, yo) {
  const mio = v.de.id === yo, N = v.de.n, a = v.a?.id === yo, J = (v.j || []).map(c => JUEGOS[color(c)].nombre);
  const s = (tu, el) => mio ? tu : `${N} ${el}`;
  // «Ana te dañó X» / «Ana le dañó X a Luis» / «Le dañaste X a Luis»
  const le = (tu, el, resto) => mio ? `Le ${tu} ${resto} a ${v.a.n}` : a ? `${N} te ${el} ${resto}` : `${N} le ${el} ${resto} a ${v.a.n}`;
  switch (v.q) {
    case 'pone': return s('Pusiste', 'puso') + ` ${J[0]} en la mesa`;
    case 'dana': return le('dañaste', 'dañó', J[0]);
    case 'saca': return le('sacaste', 'sacó', `${J[0]} de la mesa`);
    case 'gasta': return mio ? `Le quitaste la protección a ${J[0]} de ${v.a.n}` : `${N} le quitó la protección a ${a ? 'tu juego ' : ''}${J[0]}${a ? '' : ` de ${v.a.n}`}`;
    case 'arregla': return s('Arreglaste', 'arregló') + ` ${J[0]}`;
    case 'protege': return s('Protegiste', 'protegió') + ` ${J[0]}`;
    case 'enfunda': return s('Enfundaste', 'enfundó') + ` ${J[0]}: ya nadie lo toca`;
    case 'robo': return le('quitaste', 'quitó', J[0]);
    case 'cambio': {
      const de = p => p.id === yo ? 'tuyo' : p.id === v.de.id ? 'suyo' : `de ${p.n}`;
      return s('Cambiaste', 'cambió') + ` ${J[0]} (${de(v.a)}) por ${J[1]} (${de(v.b)})`;
    }
    case 'puesto': return mio ? `Cambiaste tu mesa por la de ${v.a.n}` : `${N} cambió su mesa por ${a ? 'la tuya' : `la de ${v.a.n}`}`;
    case 'pasar': return s('Pasaste', 'pasó') + (v.cuantas > 1 ? ` ${v.cuantas} problemas a los demás` : ` un problema: ahora lo tiene ${J[1]}`);
    case 'bano': return mio ? 'Mandaste a todos al baño: juegas otra vez' : `${N} mandó a todos al baño: cambia tu mano y ${N} juega otra vez`;
    case 'bota': return s('Cambiaste', 'cambió') + ` ${v.cuantas} ${v.cuantas > 1 ? 'cartas' : 'carta'}`;
    case 'salta': return mio ? 'Saltaron tu turno' : `Saltaron el turno de ${N}`;
    case 'entra': return s('Entraste', 'entró') + ' a la partida';
    case 'sale': return `${N} salió de la partida`;
  }
  return '';
}
