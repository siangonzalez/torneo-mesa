// ==================== CÓDIGOS E INVITACIONES DE SALA ====================
// Partes de las salas que no necesitan Firebase (ver sala.js): el código que identifica una
// sala, el enlace para entrar y el dibujo del QR. Sirve para cualquier juego.
import { qrcode } from './vendor/qrcode.js?v=3.24.0';

// Sin letras ni números que se confundan al dictarlos (0/O, 1/I/L, 5/S, 2/Z, 8/B, U/V).
const LETRAS = 'ACDEFGHJKMNPQRTWXY34679';
export const LARGO = 5;

export function nuevoCodigo(azar = Math.random) {
  return Array.from({ length: LARGO }, () => LETRAS[Math.floor(azar() * LETRAS.length)]).join('');
}

// Acepta lo que escriba la persona (minúsculas, espacios) o el enlace completo. '' si no sirve.
export function limpiarCodigo(texto) {
  const t = String(texto ?? '');
  const enlace = t.match(/[?&]sala=([^&#]*)/i);
  const c = (enlace ? enlace[1] : t).toUpperCase().replace(/[\s-]/g, '');
  return c.length === LARGO && [...c].every(x => LETRAS.includes(x)) ? c : '';
}

// Enlace de invitación a partir de la dirección actual de la página del juego.
export function enlaceSala(pagina, codigo) {
  const u = new URL(pagina);
  u.search = '?sala=' + codigo;
  u.hash = '';
  return u.href;
}

// QR como SVG (negro sobre blanco, con el margen blanco que piden los lectores).
export function qrSVG(texto) {
  const q = qrcode(0, 'M');
  q.addData(texto);
  q.make();
  const n = q.getModuleCount(), m = 4;
  let d = '';
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) if (q.isDark(f, c)) d += `M${c + m} ${f + m}h1v1h-1z`;
  const t = n + m * 2;
  return `<svg viewBox="0 0 ${t} ${t}" role="img" aria-label="Código QR para entrar a la sala" shape-rendering="crispEdges"><rect width="${t}" height="${t}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

// Lo que dice un QR leído con la cámara (ver escaner.js). null si no es una invitación.
// clave: lo que va después de #. otro: dirección a abrir si la sala es de otro juego de aquí;
// una página ajena nunca se abre, solo se aprovecha el código.
export function leerInvitacion(texto, pagina) {
  const codigo = limpiarCodigo(texto);
  if (!codigo) return null;
  let u;
  try { u = new URL(String(texto).trim()); } catch { return { codigo, clave: '', otro: '' }; }
  const aqui = new URL(pagina), carpeta = x => x.pathname.replace(/[^/]*$/, '');
  const base = carpeta(aqui).replace(/[^/]+\/$/, ''), juego = carpeta(u).startsWith(base) ? carpeta(u).slice(base.length) : '';
  const otro = u.origin === aqui.origin && carpeta(u) !== carpeta(aqui) && /^[a-z-]+\/$/.test(juego) ? u.href : '';
  return { codigo, clave: u.origin === aqui.origin ? decodeURIComponent(u.hash.slice(1)) : '', otro };
}
