// ==================== LA REVANCHA: reglas ====================
// Módulo puro (sin pantalla ni Firebase). Cada acción recibe el estado y devuelve uno nuevo, o null
// si no aplica (doble toque, jugada inválida). Se usan con sala.actuar().
//
// 3 rondas; en cada turno una persona es anfitriona y elige el atributo. Todos juegan en secreto
// 0, 1 o 2 cartas (o pasan) y se revela a la vez: el total más alto gana 2 puntos y el segundo 1.
//
// Estado: fase 'sala' → ('elige' → 'juega' → 'revela') por turno → 'fin'.
//   jug: [{id, p: personaje 0-5, bot, v: partidas ganadas, pts, m: mano, o: objetos en la mesa,
//     usados: atributos que ya eligió como anfitrión, hab: ya usó su habilidad en la ronda,
//     lista: su jugada secreta o null}]
//   orden: ids en orden de anfitrión; ronda (1-3); i: turno dentro de la ronda; num: cuenta de turnos;
//   atr: atributo del turno; vistos: atributos que ya salieron en la ronda;
//   mazo / pila: por robar y usadas; res: cómo salió el último turno (ver `resolver`).
// Una jugada: {pasa} o {cartas: [{c, a}], hab, a}; `a` es el id de a quién se le juega.
// Los nombres, textos y retratos no están aquí: van cifrados en revancha/datos.bin.

export const ATRIBUTOS = ['Efectividad', 'Impulso', 'Corona', 'Memoria', 'Carisma', 'Instinto'];
// Valores en el orden de ATRIBUTOS: suman 33 y cada personaje tiene el único 10 en uno.
export const PERSONAJES = [
  { hab: 'alianza', at: [5, 5, 10, 6, 2, 5] },
  { hab: 'veneno', at: [5, 4, 4, 3, 10, 7] },
  { hab: 'reglas', at: [4, 10, 3, 7, 4, 5] },
  { hab: 'espere', at: [10, 8, 6, 5, 3, 1] },
  { hab: 'memoria', at: [7, 4, 3, 10, 5, 4] },
  { hab: 'estreno', at: [5, 3, 7, 2, 6, 10] },
];
// Números que se pueden mover para balancear (ver tests/revancha.test.js)
export const AJUSTES = { objeto: 2, estreno: 3, veneno: 4, alianza: 2, reglas: 3, memoria: 4, extra: 1, mano: 4, tope: 7, pasar: 1, rondas: 3, segundoDeDos: 0 };
// Con pocas personas unas habilidades pesan más que otras: se compensa al empezar.
// Por cantidad de personas y en el orden de PERSONAJES: cartas de más o de menos, y puntos de salida.
export const VENTAJA = {
  2: { cartas: [0, 0, 0, 0, 0, 0], pts: [0, 4, 3, 6, 8, 5] },
  3: { cartas: [-2, 2, 1, 1, 2, -2], pts: [0, 0, 0, 0, 0, 0] },
  4: { cartas: [-2, 1, 0, 2, -1, 2], pts: [0, 0, 0, 0, 0, 0] },
};
export function ventaja(s, j) {
  const v = VENTAJA[s.jug.length];
  return v ? { cartas: v.cartas[j.p], pts: v.pts[j.p] - Math.min(...s.jug.map(x => v.pts[x.p])) } : { cartas: 0, pts: 0 };
}
export const MINIMO = 2, MAXIMO = 6, MAX_CARTAS = 2;

const CUANTAS = [
  [{ tipo: 'suma', n: 2 }, 12], [{ tipo: 'suma', n: 4 }, 9], [{ tipo: 'suma', n: 6 }, 5],
  ...ATRIBUTOS.map((_, atr) => [{ tipo: 'objeto', atr }, 2]),
  [{ tipo: 'doble' }, 3], [{ tipo: 'robo' }, 4], [{ tipo: 'quita' }, 4], [{ tipo: 'anula' }, 5], [{ tipo: 'cambiazo' }, 3],
];
const MAZO = CUANTAS.flatMap(([k, n]) => Array.from({ length: n }, (_, v) => ({ ...k, v })));
export const TOTAL = MAZO.length;
export const carta = c => MAZO[c];
// A estas hay que decirles a quién
export const CON_RIVAL = ['robo', 'quita', 'anula', 'cambiazo'];
export const HAB_CON_RIVAL = ['alianza', 'veneno', 'reglas'];
export const HAB_SECRETA = ['alianza', 'veneno', 'reglas', 'espere'];

export const jugador = (s, id) => s.jug.find(j => j.id === id);
export const anfitrion = s => s.orden[s.i % s.orden.length];
// Con poca gente cada quien es anfitrión dos veces por ronda
export const turnosRonda = s => s.orden.length * (s.orden.length < 4 ? 2 : 1);
const copia = s => structuredClone(s);
const personaje = j => PERSONAJES[j.p];
export const valor = (j, atr) => personaje(j).at[atr];
export const objetoDe = (j, atr) => j.o.some(c => carta(c).atr === atr) ? AJUSTES.objeto : 0;
export const estrena = (s, j, atr) => personaje(j).hab === 'estreno' && !s.vistos.includes(atr) ? AJUSTES.estreno : 0;
export const base = (s, j, atr) => valor(j, atr) + objetoDe(j, atr) + estrena(s, j, atr);

export const nueva = () => ({ fase: 'sala', num: 0, jug: [], orden: [], ronda: 0, i: 0, atr: null, vistos: [], mazo: [], pila: [], res: null, ganan: [] });

function barajar(lista, azar) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function robar(e, j, n, azar) {
  for (; n > 0 && j.m.length < AJUSTES.tope; n--) {
    if (!e.mazo.length) { e.mazo = barajar(e.pila, azar); e.pila = []; }
    if (!e.mazo.length) return;
    j.m.push(e.mazo.pop());
  }
}

// ---------- Entrar, salir, empezar ----------
// Cada quien entra con su personaje. Si quien lo tenía se desconectó, se recupera ese puesto.
export function entrar(s, id, p, presentes = []) {
  if (!PERSONAJES[p]) return null;
  const e = copia(s), yo = jugador(e, id), otro = e.jug.find(j => j.p === p && j !== yo);
  if (yo && (e.fase !== 'sala' || !otro)) { if (e.fase !== 'sala' || yo.p === p) return null; yo.p = p; return e; }
  if (yo && otro.bot) { otro.p = yo.p; yo.p = p; return e; } // cambia de personaje con un rival automático
  if (otro) {
    if (yo || (!otro.bot && presentes.includes(otro.id))) return null;
    return cambiarId(e, otro.id, id);
  }
  if (e.fase !== 'sala' || e.jug.length >= MAXIMO) return null;
  e.jug.push({ id, p, bot: false, v: 0, pts: 0, m: [], o: [], usados: [], hab: false, lista: null });
  return e;
}
function cambiarId(e, viejo, id) {
  const j = jugador(e, viejo);
  Object.assign(j, { id, bot: false });
  e.orden = e.orden.map(x => x === viejo ? id : x);
  e.ganan = e.ganan.map(x => x === viejo ? id : x);
  e.jug.forEach(x => { if (x.lista) { if (x.lista.a === viejo) x.lista.a = id; x.lista.cartas?.forEach(k => { if (k.a === viejo) k.a = id; }); } });
  e.res?.filas.forEach(f => { if (f.id === viejo) f.id = id; if (f.a === viejo) f.a = id; f.cartas.forEach(k => { if (k.a === viejo) k.a = id; }); });
  e.res?.notas.forEach(n => { if (n.de === viejo) n.de = id; if (n.a === viejo) n.a = id; });
  return e;
}
// Rival automático: juega solo, con el personaje p
export function agregarBot(s, p) {
  if (s.fase !== 'sala' || s.jug.length >= MAXIMO || !PERSONAJES[p] || s.jug.some(j => j.p === p)) return null;
  const e = copia(s);
  e.jug.push({ id: 'bot' + p, p, bot: true, v: 0, pts: 0, m: [], o: [], usados: [], hab: false, lista: null });
  return e;
}
// En la sala se va; con la partida en marcha, su puesto lo sigue jugando la máquina
export function retirar(s, id) {
  const j0 = jugador(s, id);
  if (!j0) return null;
  const e = copia(s), j = jugador(e, id);
  if (e.fase === 'sala' || e.fase === 'fin') { e.jug = e.jug.filter(x => x !== j); return e; }
  if (j.bot) return null;
  cambiarId(e, id, 'bot' + j.p); j.bot = true;
  return avanzar(e, Math.random);
}
export function iniciar(s, azar = Math.random) {
  if (!['sala', 'fin'].includes(s.fase) || s.jug.length < MINIMO) return null;
  const e = { ...nueva(), fase: 'elige', num: 1, ronda: 1, mazo: barajar([...MAZO.keys()], azar),
    jug: s.jug.map(j => ({ id: j.id, p: j.p, bot: j.bot, v: j.v, pts: 0, m: [], o: [], usados: [], hab: false, lista: null })) };
  e.orden = barajar(e.jug.map(j => j.id), azar);
  e.jug.forEach(j => { robar(e, j, AJUSTES.mano + 1 + ventaja(e, j).cartas, azar); j.pts = ventaja(e, j).pts; });
  return avanzar(e, azar);
}
export function otraVez(s) {
  if (s.fase !== 'fin') return null;
  return { ...nueva(), jug: s.jug.map(j => ({ ...j, pts: 0, m: [], o: [], usados: [], hab: false, lista: null })) };
}

// ---------- El turno ----------
export function elegir(s, id, atr, azar = Math.random) {
  if (s.fase !== 'elige' || anfitrion(s) !== id || !ATRIBUTOS[atr] || jugador(s, id).usados.includes(atr)) return null;
  const e = copia(s);
  ponerAtributo(e, atr);
  return avanzar(e, azar);
}
function ponerAtributo(e, atr) { jugador(e, anfitrion(e)).usados.push(atr); e.atr = atr; e.fase = 'juega'; }

// «espere» mueve el turno a uno de los dos atributos que están al lado en el hexágono
export const vecinos = atr => [(atr + 5) % 6, (atr + 1) % 6];

// ¿Se puede jugar esto? (sirve para la pantalla y para comprobar lo que llega)
export function valida(s, id, l) {
  const j = jugador(s, id), rival = a => a !== id && !!jugador(s, a);
  if (!j || !l) return false;
  if (l.pasa) return true;
  const cs = l.cartas || [];
  if (cs.length > MAX_CARTAS || new Set(cs.map(k => k.c)).size !== cs.length) return false;
  if (!cs.every(k => j.m.includes(k.c) && (!CON_RIVAL.includes(carta(k.c).tipo) || rival(k.a)))) return false;
  if (!l.hab) return true;
  const h = personaje(j).hab;
  return !j.hab && HAB_SECRETA.includes(h) && (!HAB_CON_RIVAL.includes(h) || rival(l.a)) && (h !== 'espere' || vecinos(s.atr).includes(l.atr));
}
export function jugar(s, id, l, num, azar = Math.random) {
  if (s.fase !== 'juega' || s.num !== num || !valida(s, id, l) || jugador(s, id).lista) return null;
  const e = copia(s);
  jugador(e, id).lista = limpia(l);
  return avanzar(e, azar);
}
const limpia = l => l.pasa ? { pasa: true } : { cartas: (l.cartas || []).map(k => ({ c: k.c, a: k.a ?? null })), hab: !!l.hab, a: l.a ?? null, atr: l.atr ?? null };
// Mientras falte alguien, se puede cambiar la jugada
export function deshacer(s, id, num) {
  if (s.fase !== 'juega' || s.num !== num || !jugador(s, id)?.lista) return null;
  const e = copia(s); jugador(e, id).lista = null; return e;
}
// Habilidad «memoria»: se usa en el momento, antes de jugar. Recupera una carta ya usada
// (menos los +6) y roba otra.
export const recuperable = c => !(carta(c).n > AJUSTES.memoria);
export function recuperar(s, id, c, num, azar = Math.random) {
  const j0 = jugador(s, id);
  if (s.fase !== 'juega' || s.num !== num || !j0 || personaje(j0).hab !== 'memoria' || j0.hab || j0.lista || !s.pila.includes(c) || !recuperable(c)) return null;
  const e = copia(s), j = jugador(e, id);
  e.pila = e.pila.filter(x => x !== c); j.m.push(c); j.hab = true;
  robar(e, j, AJUSTES.extra, azar);
  return e;
}
// Juega por quien no está: elige por el anfitrión ausente o hace pasar a quienes faltan
export function apurar(s, num, ids, azar = Math.random) {
  if (s.num !== num) return null;
  const e = copia(s);
  if (e.fase === 'elige' && ids.includes(anfitrion(e))) { const j = jugador(e, anfitrion(e)); ponerAtributo(e, pensarAtributo(e, j, azar)); }
  else if (e.fase === 'juega' && e.jug.some(j => !j.lista && ids.includes(j.id))) e.jug.forEach(j => { if (!j.lista && ids.includes(j.id)) j.lista = { pasa: true }; });
  else return null;
  return avanzar(e, azar);
}
export function seguir(s, num, azar = Math.random) {
  if (s.fase !== 'revela' || s.num !== num) return null;
  const e = copia(s);
  e.atr = null; e.num++; e.i++; e.jug.forEach(j => { j.lista = null; });
  if (e.i >= turnosRonda(e)) {
    e.i = 0; e.ronda++; e.vistos = []; e.jug.forEach(j => { j.hab = false; });
    if (e.ronda > AJUSTES.rondas) {
      const max = Math.max(...e.jug.map(j => j.pts));
      e.ganan = e.jug.filter(j => j.pts === max).map(j => j.id);
      e.jug.forEach(j => { if (j.pts === max) j.v++; });
      e.ronda = AJUSTES.rondas; e.fase = 'fin';
      return e;
    }
  }
  e.fase = 'elige';
  e.jug.forEach(j => robar(e, j, 1, azar));
  return avanzar(e, azar);
}
// La máquina hace lo suyo y, si ya están todos, se revela
function avanzar(e, azar) {
  if (e.fase === 'elige') { const j = jugador(e, anfitrion(e)); if (j.bot) ponerAtributo(e, pensarAtributo(e, j, azar)); }
  if (e.fase === 'juega') {
    for (const j of e.jug) {
      if (!j.bot || j.lista) continue;
      if (personaje(j).hab === 'memoria' && !j.hab) { const c = mejorUsada(e.pila); if (c !== undefined) { e.pila = e.pila.filter(x => x !== c); j.m.push(c); j.hab = true; robar(e, j, AJUSTES.extra, azar); } }
      j.lista = limpia(pensar(e, j, azar));
    }
    if (e.jug.every(j => j.lista)) resolver(e, azar);
  }
  return e;
}

// ---------- Revelar ----------
// Orden fijo: cambio de atributo → objetos → reglas y trampas que anulan → sumas → veneno →
// cambiazo → alianza → puntos. Si empatan, gana quien tenga menos en la carta de personaje.
// Entre dos, quedar segundo es perder: solo puntúa quien gana el turno.
export const puntosSegundo = s => s.jug.length > 2 ? 1 : AJUSTES.segundoDeDos;
export function resolver(e, azar = Math.random) {
  const en = e.orden.map(id => jugador(e, id)).sort((a, b) => puesto(e, a) - puesto(e, b)), notas = [], original = e.atr;
  const fila = new Map(en.map(j => [j.id, { id: j.id, pasa: !!j.lista.pasa, cartas: (j.lista.cartas || []).map(k => ({ ...k, nula: false })), hab: !!j.lista.hab, a: j.lista.a ?? null, base: 0, suma: 0, total: 0, pts: 0 }]));
  const juegan = en.filter(j => !fila.get(j.id).pasa), F = id => fila.get(id), usa = h => juegan.filter(j => F(j.id).hab && personaje(j).hab === h);
  for (const j of en) { const cs = F(j.id).cartas.map(k => k.c); j.m = j.m.filter(c => !cs.includes(c)); if (F(j.id).hab) j.hab = true; }
  for (const j of usa('espere')) { e.atr = j.lista.atr; notas.push({ q: 'espere', de: j.id, atr: e.atr }); }
  for (const j of usa('reglas')) { const f = F(j.lista.a); f.cartas.forEach(k => { k.nula = true; }); 
    const k = f.cartas.slice().sort((x, y) => (carta(y.c).n || 3) - (carta(x.c).n || 3))[0];
    if (k && !k.va) { k.va = j.id; j.m.push(k.c); }
    notas.push({ q: 'reglas', de: j.id, a: j.lista.a, n: f.cartas.length, c: k?.c ?? null }); }
  const cartasDe = tipo => juegan.flatMap(j => F(j.id).cartas.filter(k => !k.nula && carta(k.c).tipo === tipo).map(k => ({ j, k })));
  for (const { j, k } of cartasDe('anula')) {
    const mejor = F(k.a).cartas.filter(x => !x.nula && carta(x.c).tipo === 'suma').sort((x, y) => carta(y.c).n - carta(x.c).n)[0];
    if (mejor) mejor.nula = true;
    notas.push({ q: 'anula', de: j.id, a: k.a, c: mejor?.c ?? null });
  }
  for (const { j, k } of cartasDe('objeto')) { const rep = j.o.find(c => carta(c).atr === carta(k.c).atr); if (rep === undefined) j.o.push(k.c); else e.pila.push(k.c); }
  for (const { j, k } of cartasDe('quita')) {
    const r = jugador(e, k.a), c = r.o.find(x => carta(x).atr === e.atr) ?? r.o[Math.floor(azar() * r.o.length)];
    if (c !== undefined) { r.o = r.o.filter(x => x !== c); if (j.o.some(x => carta(x).atr === carta(c).atr)) e.pila.push(c); else j.o.push(c); }
    notas.push({ q: 'quita', de: j.id, a: k.a, c: c ?? null });
  }
  for (const j of juegan) {
    const f = F(j.id);
    f.carta = valor(j, e.atr); f.objeto = objetoDe(j, e.atr); f.estreno = estrena(e, j, e.atr);
    f.base = f.carta + f.objeto + f.estreno;
    f.suma = f.cartas.reduce((t, k) => t + (k.nula ? 0 : carta(k.c).n || 0), 0);
    f.total = f.base + f.suma + (f.hab && personaje(j).hab === 'reglas' ? AJUSTES.reglas : 0);
  }
  for (const j of usa('veneno')) { const r = F(j.lista.a), n = AJUSTES.veneno; if (!r.pasa) r.total -= n; F(j.id).total += n; notas.push({ q: 'veneno', de: j.id, a: j.lista.a }); }
  for (const { j, k } of cartasDe('cambiazo')) { const a = F(j.id), b = F(k.a), va = !b.pasa; if (va) [a.total, b.total] = [b.total, a.total]; notas.push({ q: 'cambiazo', de: j.id, a: k.a, va }); }
  for (const j of usa('alianza')) { const a = F(j.id), b = F(j.lista.a), va = !b.pasa && b.total + AJUSTES.alianza > a.total; if (va) a.total = b.total + AJUSTES.alianza; notas.push({ q: 'alianza', de: j.id, a: j.lista.a, va }); }
  const dobles = cartasDe('doble'), por = dobles.length ? 2 : 1;
  if (dobles.length) notas.push({ q: 'doble', de: dobles[0].j.id });
  for (const { j, k } of cartasDe('robo')) {
    const r = jugador(e, k.a), c = r.m[Math.floor(azar() * r.m.length)];
    if (c !== undefined) { r.m = r.m.filter(x => x !== c); j.m.push(c); }
    notas.push({ q: 'robo', de: j.id, a: k.a, va: c !== undefined });
  }
  const orden = juegan.map(j => F(j.id)).sort((a, b) => b.total - a.total || a.carta - b.carta), igual = (a, b) => a.total === b.total && a.carta === b.carta;
  orden.forEach((f, i) => { f.lugar = i && igual(f, orden[i - 1]) ? orden[i - 1].lugar : i + 1; f.pts = f.lugar === 1 ? 2 * por : f.lugar === 2 ? por * puntosSegundo(e) : 0; jugador(e, f.id).pts += f.pts; });
  for (const j of en) {
    const f = F(j.id);
    f.cartas.forEach(k => { if (!k.va && (carta(k.c).tipo !== 'objeto' || k.nula)) e.pila.push(k.c); });
    if (f.pasa) robar(e, j, AJUSTES.pasar, azar);
  }
  if (!e.vistos.includes(e.atr)) e.vistos.push(e.atr);
  e.res = { atr: e.atr, original, doble: por === 2, notas, filas: [...orden, ...en.filter(j => F(j.id).pasa).map(j => F(j.id))] };
  e.fase = 'revela';
  return e;
}
const puesto = (e, j) => (e.orden.indexOf(j.id) - e.i % e.orden.length + e.orden.length) % e.orden.length;

// ---------- Rivales automáticos ----------
const mejorUsada = pila => pila.filter(c => carta(c).n && recuperable(c)).sort((x, y) => carta(y).n - carta(x).n)[0];
// Juegan con lo que vería una persona: los valores y objetos de la mesa, sus cartas y los puntos.
// No miran las manos ni las jugadas de los demás.
function pensarAtributo(e, j, azar) {
  const otros = e.jug.filter(x => x !== j), quedan = ATRIBUTOS.map((_, a) => a).filter(a => !j.usados.includes(a));
  const nota = a => base(e, j, a) - Math.max(...otros.map(o => base(e, o, a))) * .6 + azar() * 3;
  return quedan.map(a => [nota(a), a]).sort((x, y) => y[0] - x[0])[0][1];
}
export function pensar(e, j, azar = Math.random) {
  const otros = e.jug.filter(x => x !== j), a = e.atr, mio = base(e, j, a), h = personaje(j).hab;
  const esp = o => base(e, o, a) + 2.2, orden = otros.slice().sort((x, y) => esp(y) - esp(x)), fuerte = orden[0], meta = esp(fuerte) + azar() * 4 - 1, segundo = orden[1] ? esp(orden[1]) : 0;
  const puntero = otros.slice().sort((x, y) => y.pts - x.pts || azar() - .5)[0];
  const sumas = j.m.filter(c => carta(c).tipo === 'suma').sort((x, y) => carta(x).n - carta(y).n), de = t => j.m.find(c => carta(c).tipo === t);
  const ultimo = e.ronda === AJUSTES.rondas && e.i >= turnosRonda(e) - 2;
  const l = { cartas: [], hab: false, a: null, atr: null };
  let total = mio;
  // Habilidad: cuando ayuda de verdad
  if (!j.hab && h === 'alianza' && mio < esp(fuerte)) { l.hab = true; l.a = fuerte.id; total = meta; }
  if (!j.hab && h === 'veneno' && mio + 6 + 3 >= meta - 3) { l.hab = true; l.a = fuerte.id; total += 2 * AJUSTES.veneno; }
  if (!j.hab && h === 'reglas' && mio + 4 >= esp(fuerte) - 2) { l.hab = true; l.a = fuerte.id; total += 2 + AJUSTES.reglas; }
  if (!j.hab && h === 'espere') {
    const atr = vecinos(a).sort((x, y) => base(e, j, y) - base(e, j, x))[0];
    if (base(e, j, atr) >= mio + 3) { l.hab = true; l.atr = atr; total = base(e, j, atr) + 1; }
  }
  const falta = meta - total;
  // La combinación más barata que alcance; si ninguna alcanza, mejor guardar
  const opciones = [[], ...sumas.map(c => [c]), ...sumas.flatMap((c, i) => sumas.slice(i + 1).map(d => [c, d]))]
    .map(cs => ({ cs, n: cs.reduce((t, c) => t + carta(c).n, 0) })).sort((x, y) => x.n - y.n || x.cs.length - y.cs.length);
  const gana = opciones.find(o => o.n >= falta), segunda = puntosSegundo(e) && opciones.find(o => total + o.n >= segundo);
  const elegida = gana || (segunda && (ultimo || segunda.n <= 4) ? segunda : null);
  if (elegida) l.cartas = elegida.cs.map(c => ({ c, a: null }));
  const cabe = () => l.cartas.length < MAX_CARTAS, pon = (c, r = null) => { if (c !== undefined && cabe()) l.cartas.push({ c, a: r }); };
  if (!gana && !l.hab && cabe() && fuerte) pon(de('cambiazo'), fuerte.id);
  if (gana && azar() < .5) pon(de('doble'));
  if (elegida && azar() < .6) pon(de('anula'), fuerte.id);
  const conObjeto = otros.filter(o => o.o.length).sort((x, y) => y.o.length - x.o.length)[0];
  if (conObjeto) pon(de('quita'), conObjeto.id);
  if (puntero?.m.length) pon(de('robo'), puntero.id);
  if (!ultimo) pon(j.m.find(c => carta(c).tipo === 'objeto' && !objetoDe(j, carta(c).atr)));
  if (!l.cartas.length && !l.hab && !elegida && j.m.length < AJUSTES.tope) return { pasa: true };
  return l;
}
