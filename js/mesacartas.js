// ==================== LA MESA PERFECTA: textos de las cartas ====================
// Este es el archivo para cambiar nombres y frases. Se puede editar cualquier texto entre comillas.
// Lo que NO se debe cambiar: el orden de los colores ni la cantidad de frases de cada lista (cada
// frase es una carta del mazo: 4 problemas y 4 soluciones por color). Lo revisa tests/mesa.test.js.
// Conviene que cada frase tenga menos de 45 letras para que quepa en la carta.

export const JUEGOS = [
  { nombre: 'La Isla', color: 'amarillo',
    problemas: ['Salió el 7', 'Nadie te cambia nada', 'Te cerraron la carretera', 'Tu número nunca sale'],
    soluciones: ['Te cambio dos ovejas por un trigo', 'Encontraste puerto', '¡Por fin salió tu número!', 'Te regalaron un ladrillo'] },
  { nombre: 'El Monstruo', color: 'verde',
    problemas: ['Te sacaron de la ciudad', 'Todos te pegan a ti', 'Te quedaste sin energía', 'Lanzaste tres veces para nada'],
    soluciones: ['Tres corazones', 'Siesta de monstruo', 'Te creció otra cabeza', 'Desayunaste un edificio'] },
  { nombre: 'Los Piratas', color: 'azul',
    problemas: ['Te hundieron el barco', 'Se acabó el ron', 'Motín a bordo', 'No sopló el viento'],
    soluciones: ['Apareció un cofre', 'Viento a favor', 'Cañones nuevos', 'El loro sabía el camino'] },
  { nombre: 'La Guerra', color: 'rojo',
    problemas: ['Perdiste 10 contra 1', 'Tu aliado te traicionó', 'Te rompieron el continente', 'Atacaste por aburrimiento'],
    soluciones: ['Llegaron refuerzos', 'Sacaste puros seises', 'Pacto de no agresión', 'Nadie mira tu frontera'] },
  // El comodín sirve con cualquier color: 1 problema y 4 soluciones
  { nombre: 'Juego prestado', color: 'comodín',
    problemas: ['Se regó la gaseosa'],
    soluciones: ['Leamos el reglamento', 'Llegó la pizza', 'Apareció la ficha perdida', 'El anfitrión puso orden'] },
];

// `que` se lee al tocar la carta.
export const ESPECIALES = {
  cambio: { nombre: 'Cambiemos', que: 'Intercambia dos juegos entre dos jugadores.' },
  robo: { nombre: 'Préstamelo y te lo devuelvo', que: 'Quédate con un juego de otra persona.' },
  pasar: { nombre: 'Mal perdedor', que: 'Pasa tus problemas a juegos sanos de los demás.' },
  bano: { nombre: 'Pausa para el baño', que: 'Los demás botan su mano y pierden un turno: juegas otra vez.' },
  puesto: { nombre: 'Cambio de puesto', que: 'Cambia tu mesa completa por la de otra persona.' },
};
