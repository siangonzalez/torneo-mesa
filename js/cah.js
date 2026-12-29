// ==================== CARDS AGAINST HUMANITY: reglas ====================
// Módulo puro (sin pantalla ni Firebase). Cada acción recibe el estado y devuelve uno nuevo, o
// null si no aplica (doble toque, jugada tarde, no es tu turno). Se usan con sala.actuar(), que
// las puede repetir si dos celulares actúan a la vez.
//
// Estado: fase 'sala' → 'jugar' → 'juzgar' → 'resultado' → … → 'fin'.
//   jug: [{id, n: nombre, p: puntos, m: mano}] en orden de turno; zar: id del Card Czar;
//   idioma: 'es' o 'en' (las cartas son las mismas, en el mismo orden; solo cambia el texto);
//   negra: posición en NEGRAS; jugadas: [{id, c: [blancas]}]; mb / mn: mazos por repartir.
import { NEGRAS, BLANCAS } from './cahcartas.js?v=3.17.0';
import { NEGRAS_ES, BLANCAS_ES } from './cahes.js?v=3.17.0';

export const MANO = 10, MINIMO = 3, MAXIMO = 16, METAS = [5, 7, 10, 0]; // 0 = hasta acabar las cartas

export const pick = i => /haiku/i.test(NEGRAS[i]) ? 3 : Math.max(1, NEGRAS[i].split('_').length - 1);

// Textos de las cartas en un idioma. Las salas creadas antes de la versión en español no tienen idioma.
export const IDIOMAS = ['es', 'en'];
export const textos = idioma => idioma === 'es' ? { negras: NEGRAS_ES, blancas: BLANCAS_ES } : { negras: NEGRAS, blancas: BLANCAS };

export function nueva(meta = 7, idioma = 'es') {
  return { fase: 'sala', meta, idioma, ronda: 0, jug: [], zar: null, negra: null, jugadas: [], abiertas: 0, gana: null, mb: [], mn: [], motivo: null, aviso: null };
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
  const e = { ...nueva(s.meta, s.idioma || 'en'), jug: s.jug.map(j => ({ id: j.id, n: j.n, p: 0, m: [] })) };
  e.mb = barajar(BLANCAS.map((_, i) => i), azar);
  e.mn = barajar(NEGRAS.map((_, i) => i), azar);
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
  if (e.jug.some(j => j.m.length < pick(e.negra))) return acabar(e, 'blancas');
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
  if (cartas.length !== pick(s.negra) || new Set(cartas).size !== cartas.length || !cartas.every(c => j.m.includes(c))) return null;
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
export function completar(negra, cartas, idioma) {
  const { negras, blancas } = textos(idioma), trozos = negras[negra].split('_'), puestas = cartas.map(c => blancas[c]);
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
