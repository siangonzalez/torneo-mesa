// Configuración pública del proyecto de Firebase, compartida por el torneo (app.js) y las salas
// de juego (sala.js). No es secreta: el acceso lo controlan las reglas (database.rules.json).
export const firebaseConfig = {
  apiKey: "AIzaSyAh_JOEu_hU-GpaJnf-rsMEa1p2hpfuy_k",
  authDomain: "torneo-mesa.firebaseapp.com",
  databaseURL: "https://torneo-mesa-default-rtdb.firebaseio.com",
  projectId: "torneo-mesa",
  storageBucket: "torneo-mesa.firebasestorage.app",
  messagingSenderId: "541715613556",
  appId: "1:541715613556:web:4a4ef8b65d707304238e21"
};
