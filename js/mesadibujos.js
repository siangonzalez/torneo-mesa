// ==================== LA MESA PERFECTA: dibujos ====================
// Dibujos propios en SVG (48×48), con el mismo trazo negro. `dibujo(nombre)` devuelve el SVG.
const B = '#fff', N = '#17121f';
const D = {
  // Juegos, en el orden de JUEGOS
  isla: `<path d="M4 37q20-14 40 0z" fill="#ffe9a8"/><path d="M23 32q-1-9 3-17" fill="none" stroke-width="4"/><path d="M26 15q-9-6-15 2 8-2 15-2zM26 15q0-10 10-9-3 7-10 9zM26 15q10-2 13 7-8-1-13-7z" fill="#35a35f"/><path d="M3 42q5-4 10 0t10 0 10 0 11 0" fill="none"/>`,
  monstruo: `<path d="M10 20 7 7l10 6M38 20l3-13-10 6" fill="${B}"/><path d="M8 26q0-14 16-14t16 14v16H8z" fill="#8be0a4"/><circle cx="18" cy="23" r="4.5" fill="${B}"/><circle cx="31" cy="23" r="4.5" fill="${B}"/><circle cx="19" cy="23" r="1.3" fill="${N}"/><circle cx="30" cy="23" r="1.3" fill="${N}"/><path d="M14 32h20v5H14z" fill="${B}"/><path d="M19 32v5M24 32v5M29 32v5"/>`,
  piratas: `<path d="M24 5v27"/><path d="M26 8q13 4 13 19H26z" fill="${B}"/><path d="M22 11q-11 4-12 16h12z" fill="${B}"/><path d="M5 32h38l-6 10H12z" fill="#b87440"/><circle cx="18" cy="37" r="1.6" fill="${N}"/><circle cx="25" cy="37" r="1.6" fill="${N}"/><circle cx="32" cy="37" r="1.6" fill="${N}"/>`,
  guerra: `<path d="M7 35q0-20 17-20t17 20z" fill="#b9c27a"/><path d="M4 35h40v5H4z" fill="#8f9a50"/><path d="m24 19 2.4 4.8 5.3.8-3.8 3.7.9 5.2-4.8-2.5-4.8 2.5.9-5.2-3.8-3.7 5.3-.8z" fill="${B}"/><path d="M24 15V8" />`,
  prestado: `<path d="M8 20h32v22H8z" fill="${B}"/><path d="M5 12h38v9H5z" fill="#ffd98a"/><path d="M20 29q0-5 4.5-5t4.5 4q0 3-4.5 5v2" fill="none" stroke-width="3"/><circle cx="24.5" cy="38.5" r="1" fill="${N}"/>`,
  // Especiales
  cambio: `<path d="M6 17h24v-7l13 11-13 11v-7" fill="${B}" transform="translate(0 -5)"/><path d="M42 31H18v-7L5 35l13 11v-7h24z" fill="#ffd21f" transform="translate(0 -1)"/>`,
  robo: `<path d="M17 5h26v20H17z" fill="#ffd98a"/><path d="M17 11h26"/><path d="M4 31h7l9-6q4-2 5 2l-5 5h15q4 0 4 3t-4 3l-15 5H4z" fill="${B}"/>`,
  pasar: `<circle cx="20" cy="25" r="15" fill="#ffb3a8"/><path d="m11 18 6 3M29 18l-6 3M13 34q7-7 14 0" fill="none"/><path d="M36 8q5 2 3 7M42 5q5 5 1 13" fill="none"/>`,
  bano: `<path d="M17 8h20v26H17z" fill="${B}"/><ellipse cx="17" cy="21" rx="8" ry="13" fill="${B}"/><ellipse cx="17" cy="21" rx="2.5" ry="4.5" fill="${N}"/><path d="M37 30v13l-4-3-4 3-4-3-4 3v-9" fill="${B}"/>`,
  puesto: `<path d="M13 5h19v20H13z" fill="#ffd98a"/><path d="M9 25h28v6H9z" fill="#b87440"/><path d="M12 31v12M34 31v12M19 10v10M26 10v10"/>`,
  // Estados y tipos
  rayo: `<path d="M28 3 9 27h12l-4 18 21-26H26z" fill="#ffd21f"/>`,
  cura: `<path d="M17 6h14v11h11v14H31v11H17V31H6V17h11z" fill="#7cf0b0"/>`,
  escudo: `<path d="M24 4 41 10v13q0 14-17 21Q7 37 7 23V10z" fill="#9fd0ff"/><path d="m15 23 7 7 12-13" fill="none" stroke-width="4"/>`,
  candado: `<path d="M15 22v-7q0-10 9-10t9 10v7" fill="none" stroke-width="5"/><path d="M8 21h32v22H8z" fill="#ffd21f"/><path d="M24 29v7" stroke-width="5"/>`,
};
export const dibujo = (nombre, clase = '') => `<svg class="${clase}" viewBox="0 0 48 48" aria-hidden="true" stroke="${N}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${D[nombre]}</svg>`;
export const DE_JUEGO = ['isla', 'monstruo', 'piratas', 'guerra', 'prestado'];
