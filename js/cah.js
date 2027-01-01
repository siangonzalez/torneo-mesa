// ==================== CARDS AGAINST HUMANITY: reglas ====================
// Módulo puro (sin pantalla ni Firebase). Cada acción recibe el estado y devuelve uno nuevo, o
// null si no aplica (doble toque, jugada tarde, no es tu turno). Se usan con sala.actuar(), que
// las puede repetir si dos celulares actúan a la vez.
//
// Estado: fase 'sala' → 'jugar' → 'juzgar' → 'resultado' → … → 'fin'.
//   jug: [{id, n: nombre, p: puntos, m: mano}] en orden de turno; zar: id del Card Czar;
//   idioma: 'es' o 'en' (las cartas son las mismas, en el mismo orden; solo cambia el texto);
//   negra: posición en NEGRAS; jugadas: [{id, c: [blancas]}]; mb / mn: mazos por repartir;
//   prop: tarjetas escritas por los jugadores [{k: 'n' o 'b', t: texto, x: 1 si se quitó}]. En los
//   mazos y las manos, la tarjeta propia i es el número PROPIA + i.
import { NEGRAS, BLANCAS } from './cahcartas.js?v=3.20.0';
import { NEGRAS_ES, BLANCAS_ES } from './cahes.js?v=3.20.0';

export const MANO = 10, MINIMO = 3, MAXIMO = 16, METAS = [5, 7, 10, 0]; // 0 = hasta acabar las cartas

export const PROPIA = 1000, MAX_PROPIAS = 150, LARGO_TARJETA = 120;
const espacios = t => Math.max(1, t.split('_').length - 1);
export const pick = (i, prop = []) => i >= PROPIA ? espacios(prop[i - PROPIA].t) : /haiku/i.test(NEGRAS[i]) ? 3 : espacios(NEGRAS[i]);

// Textos de las cartas en un idioma. Las salas creadas antes de la versión en español no tienen idioma.
export const IDIOMAS = ['es', 'en'];
export const textos = idioma => idioma === 'es' ? { negras: NEGRAS_ES, blancas: BLANCAS_ES } : { negras: NEGRAS, blancas: BLANCAS };

export const blanca = (s, c) => c >= PROPIA ? s.prop[c - PROPIA].t : textos(s.idioma).blancas[c];

// Arregla el texto de una tarjeta escrita a mano; '' si no sirve. Las blancas terminan en punto,
// como las del juego; las negras tienen máximo 3 espacios «_».
export function limpiarTarjeta(k, texto) {
  let t = String(texto || '').replace(/[\u0000-\u001f\u007f]/g, ' ');
  t = k === 'n' ? t.replace(/_+/g, '_') : t.replace(/_/g, ' ');
  t = t.replace(/\s+/g, ' ').trim().slice(0, LARGO_TARJETA).trim();
  if (!/[\p{L}\p{N}]/u.test(t) || t.split('_').length > 4) return '';
  return k === 'b' && /[\p{L}\p{N})]$/u.test(t) ? t + '.' : t;
}
const llave = (k, t) => k + t.toLocaleLowerCase('es').replace(/[.\s]+$/, '');

// Suma tarjetas propias a la sala. A mitad de partida entran revueltas en el mazo que queda.
export function agregarTarjetas(s, tarjetas, azar = Math.random) {
  const e = copia(s), p = e.prop ??= [], { negras, blancas } = textos(e.idioma);
  const hay = new Set([...negras.map(t => llave('n', t)), ...blancas.map(t => llave('b', t)), ...p.filter(x => !x.x).map(x => llave(x.k, x.t))]);
  let vivas = p.filter(x => !x.x).length, cambio = false;
  for (const { k, t: crudo } of tarjetas) {
    const t = limpiarTarjeta(k, crudo);
    if (!['n', 'b'].includes(k) || !t || hay.has(llave(k, t)) || vivas >= MAX_PROPIAS) continue;
    hay.add(llave(k, t)); vivas++; cambio = true;
    const previa = p.find(x => x.x && x.k === k && x.t === t);
    if (previa) { delete previa.x; continue; } // se había quitado: sigue en el mazo de esta partida
    p.push({ k, t });
    if (enJuego(e)) { const m = k === 'n' ? e.mn : e.mb; m.splice(Math.floor(azar() * (m.length + 1)), 0, PROPIA + p.length - 1); }
  }
  return cambio ? e : null;
}

// Quitarla vale desde la próxima partida: en la actual ya puede estar en la mano de alguien.
export function quitarTarjeta(s, k, t) {
  const i = (s.prop || []).findIndex(x => !x.x && x.k === k && x.t === t);
  if (i < 0) return null;
  const e = copia(s);
  e.prop[i].x = 1;
  return e;
}

export function nueva(meta = 7, idioma = 'es') {
  return { fase: 'sala', meta, idioma, ronda: 0, jug: [], zar: null, negra: null, jugadas: [], abiertas: 0, gana: null, mb: [], mn: [], motivo: null, aviso: null, prop: [] };
}

function barajar(lista, azar) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const copia = s => structuredClone(s);
export const jugador = (s, id) => s.jug.find(j => j.id === id);
const rellenarMano = (s, j) => { while (j.m.length < MANO && s.mb.length) j.m.push(s.mb.pop()); };
export const enJuego = s => ['jugar', 'juzgar', 'resultado'].includes(s.fase);
// Quiénes faltan por jugar carta en esta ronda
export const faltan = s => s.fase !== 'jugar' ? [] : s.jug.filter(j => j.id !== s.zar && !s.jugadas.some(x => x.id === j.id));

// Entra un jugador. Si el nombre es de alguien que se desconectó, recupera su puesto (pasa cuando
// abre el enlace en otro navegador); si es de alguien presente, se le agrega un número.
export function entrar(s, id, nombre, presentes = []) {
  if (!nombre) return null;
  const e = copia(s), igual = n => n.toLocaleLowerCase('es');
  const ya = jugador(e, id);
  if (ya) { if (ya.n === nombre) return null; }
  else {
    const previo = e.jug.find(j => igual(j.n) === igual(nombre) && !presentes.includes(j.id));
    if (previo) {
      const viejo = previo.id;
      previo.id = id;
      if (e.zar === viejo) e.zar = id;
      if (e.gana === viejo) e.gana = id;
      e.jugadas.forEach(x => { if (x.id === viejo) x.id = id; });
      return e;
    }
    if (e.jug.length >= MAXIMO) return null;
    if (enJuego(e) && e.mb.length < MANO) return null;
  }
  let n = nombre;
  for (let k = 2; e.jug.some(j => j.id !== id && igual(j.n) === igual(n)); k++) n = `${nombre} ${k}`;
  if (ya) { if (ya.n === n) return null; ya.n = n; return e; }
  const j = { id, n, p: 0, m: [] };
  if (enJuego(e)) rellenarMano(e, j);
  e.jug.push(j);
  return e;
}

export function cambiarMeta(s, meta) {
  return s.fase === 'sala' && METAS.includes(meta) && s.meta !== meta ? { ...copia(s), meta } : null;
}

// Se puede cambiar en cualquier momento: cada carta tiene su equivalente en el otro idioma.
export function cambiarIdioma(s, idioma) {
  return IDIOMAS.includes(idioma) && (s.idioma || 'en') !== idioma ? { ...copia(s), idioma } : null;
}

export function iniciar(s, azar = Math.random) {
  if (!['sala', 'fin'].includes(s.fase) || s.jug.length < MINIMO) return null;
  const prop = (s.prop || []).filter(x => !x.x), propias = k => prop.flatMap((x, i) => x.k === k ? [PROPIA + i] : []);
  const e = { ...nueva(s.meta, s.idioma || 'en'), prop, jug: s.jug.map(j => ({ id: j.id, n: j.n, p: 0, m: [] })) };
  e.mb = barajar([...BLANCAS.keys(), ...propias('b')], azar);
  e.mn = barajar([...NEGRAS.keys(), ...propias('n')], azar);
  e.jug.forEach(j => rellenarMano(e, j));
  return ronda(e, Math.floor(azar() * e.jug.length));
}

function acabar(e, motivo) {
  return { ...e, fase: 'fin', motivo, zar: null, negra: null, jugadas: [], abiertas: 0 };
}

function ronda(e, turno) {
  if (e.jug.length < MINIMO) return acabar(e, 'gente');
  if (!e.mn.length) return acabar(e, 'negras');
  e.negra = e.mn.pop();
  if (e.jug.some(j => j.m.length < pick(e.negra, e.prop))) return acabar(e, 'blancas');
  e.zar = e.jug[turno % e.jug.length].id;
  Object.assign(e, { fase: 'jugar', ronda: e.ronda + 1, jugadas: [], abiertas: 0, gana: null });
  return e;
}

function aJuzgar(e, azar) {
  Object.assign(e, { fase: 'juzgar', jugadas: barajar(e.jugadas, azar), abiertas: 0 });
  return e;
}

// Juega las cartas (en orden) y repone la mano al azar del mazo.
export function jugar(s, id, cartas, azar = Math.random) {
  const j = jugador(s, id);
  if (s.fase !== 'jugar' || !j || id === s.zar || s.jugadas.some(x => x.id === id)) return null;
  if (cartas.length !== pick(s.negra, s.prop) || new Set(cartas).size !== cartas.length || !cartas.every(c => j.m.includes(c))) return null;
  const e = copia(s), yo = jugador(e, id);
  yo.m = yo.m.filter(c => !cartas.includes(c));
  rellenarMano(e, yo);
  e.jugadas.push({ id, c: cartas.slice() });
  return faltan(e).length ? e : aJuzgar(e, azar);
}

// Regla de la casa «Never Have I Ever»: cambiar una carta que no entiendes, confesándolo.
export function noEntiendo(s, id, carta) {
  const j = jugador(s, id);
  if (!enJuego(s) || !j || !j.m.includes(carta) || !s.mb.length) return null;
  const e = copia(s), yo = jugador(e, id);
  yo.m = yo.m.filter(c => c !== carta);
  e.mb.unshift(carta);
  rellenarMano(e, yo);
  e.aviso = { k: (s.aviso?.k || 0) + 1, n: yo.n, c: carta };
  return e;
}

// El Czar no espera a quienes faltan.
export function noEsperar(s, id, azar = Math.random) {
  return s.fase === 'jugar' && id === s.zar && s.jugadas.length ? aJuzgar(copia(s), azar) : null;
}

export function abrir(s, id) {
  return s.fase === 'juzgar' && id === s.zar && s.abiertas < s.jugadas.length ? { ...copia(s), abiertas: s.abiertas + 1 } : null;
}

export function elegir(s, id, i) {
  if (s.fase !== 'juzgar' || id !== s.zar || s.abiertas < s.jugadas.length || !s.jugadas[i]) return null;
  const e = copia(s), g = jugador(e, e.jugadas[i].id);
  e.gana = e.jugadas[i].id;
  if (g) g.p++;
  e.fase = 'resultado';
  return e;
}

// Pasa a la ronda siguiente (cualquiera puede). `n` es la ronda que veía quien tocó el botón:
// si otro ya la pasó, no la pasa dos veces.
export function siguiente(s, n) {
  if (s.fase !== 'resultado' || s.ronda !== n) return null;
  const e = copia(s), g = jugador(e, e.gana);
  if (e.meta && g && g.p >= e.meta) return acabar(e, 'meta');
  return ronda(e, e.jug.findIndex(j => j.id === e.zar) + 1);
}

// Salta la ronda sin dar punto, por si el Czar se fue o la carta no gustó.
export function saltar(s, n) {
  if (!['jugar', 'juzgar'].includes(s.fase) || s.ronda !== n) return null;
  const e = copia(s);
  return ronda(e, e.jug.findIndex(j => j.id === e.zar) + 1);
}

export function retirar(s, id, azar = Math.random) {
  const i = s.jug.findIndex(j => j.id === id);
  if (i < 0) return null;
  const e = copia(s), eraZar = e.zar === id;
  e.mb.unshift(...e.jug[i].m);
  e.jug.splice(i, 1);
  if (!enJuego(e)) return e;
  if (e.jug.length < MINIMO) return acabar(e, 'gente');
  if (eraZar) {
    if (e.fase !== 'resultado') return ronda(e, i);
    e.zar = e.jug[(i - 1 + e.jug.length) % e.jug.length].id; // así el turno sigue con quien tocaba
    return e;
  }
  if (e.fase === 'jugar') {
    e.jugadas = e.jugadas.filter(x => x.id !== id);
    if (e.jugadas.length && !faltan(e).length) return aJuzgar(e, azar);
  }
  return e;
}

// Texto de la carta negra con las blancas puestas: [{t, b}] (b = viene de una carta blanca).
// Las que no caben en un espacio (preguntas, haiku) quedan en `extra`.
export function completar(negra, cartas, idioma, prop = []) {
  const trozos = (negra >= PROPIA ? prop[negra - PROPIA].t : textos(idioma).negras[negra]).split('_'), puestas = cartas.map(c => blanca({ idioma, prop }, c));
  const partes = [];
  trozos.forEach((t, i) => {
    if (t) partes.push({ t, b: false });
    if (i < trozos.length - 1) partes.push(i < puestas.length ? { t: puestas[i].replace(/\.$/, ''), b: true } : { t: null, b: true });
  });
  return { partes, extra: puestas.slice(trozos.length - 1) };
}

export function posiciones(s) {
  return s.jug.map(j => ({ id: j.id, n: j.n, p: j.p })).sort((a, b) => b.p - a.p);
}
