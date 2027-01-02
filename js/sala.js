// ==================== SALAS: varios celulares en la misma partida ====================
// Conexión reutilizable para cualquier juego. No sabe nada de reglas ni de pantallas: guarda un
// `estado` (cualquier objeto) y lo mantiene igual en todos los celulares.
//
//   const sala = await crearSala('mijuego', estadoInicial);   // o: await abrirSala(codigo, 'mijuego')
//   sala.codigo; sala.yo;                                     // código para el QR; id de este celular
//   sala.escuchar({ estado: e => pintar(e), presentes: ids => {}, conexion: ok => {} });
//   await sala.actuar(e => nuevoEstado);                      // cambia el estado; null = no hacer nada
//   sala.cerrar();                                            // deja de escuchar
//
// `actuar` recibe una función pura (estado → estado nuevo o null). Si dos celulares actúan a la
// vez, Firebase la vuelve a correr sobre el estado más reciente: no se pierde ninguna jugada, y
// no hay un celular «principal» que tenga que quedarse encendido.
//
// En la base: salas/<código>/{juego, creada, dueno, estado, presentes/<id>}. El estado va como
// texto JSON para que Firebase no borre listas vacías ni limite los nombres de las claves.
// Entra cualquiera que tenga el código, sin cuenta (sesión anónima). Esa sesión vive en una app
// de Firebase aparte ('salas') y no toca la sesión de Google del torneo.
import{initializeApp}from"https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import{getDatabase,ref,onValue,get,set,remove,runTransaction,onDisconnect,serverTimestamp}from"https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import{getAuth,signInAnonymously}from"https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import{firebaseConfig}from"./firebaseconfig.js?v=3.22.2";
import{nuevoCodigo}from"./salacodigo.js?v=3.22.2";

const MIAS = 'salas_mias', VENCE_MS = 24 * 60 * 60 * 1000;
let db = null, auth = null;

// error.code: 'sin-activar' (faltan los permisos en Firebase), 'no-existe', 'otro-juego', 'red'
function fallo(code, causa) { const e = new Error(code); e.code = code; e.cause = causa; return e; }
function traducir(e) {
  const c = String(e?.code || e?.message || e);
  if (/admin-restricted|operation-not-allowed|configuration-not-found|permission.denied/i.test(c)) return fallo('sin-activar', e);
  return e?.code && ['no-existe', 'otro-juego'].includes(e.code) ? e : fallo('red', e);
}
const conLimite = (p, ms = 15000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(fallo('red')), ms))]);

async function sesion() {
  if (!db) {
    const app = initializeApp(firebaseConfig, 'salas');
    db = getDatabase(app); auth = getAuth(app);
  }
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);
  return auth.currentUser.uid;
}

// Las salas de este celular que ya vencieron se borran al crear otra.
function mias() { try { return JSON.parse(localStorage.getItem(MIAS)) || []; } catch { return []; } }
async function limpiarViejas() {
  const vivas = [];
  for (const s of mias()) {
    if (Date.now() - s.at < VENCE_MS) vivas.push(s);
    else await remove(ref(db, 'salas/' + s.codigo)).catch(() => {});
  }
  localStorage.setItem(MIAS, JSON.stringify(vivas));
}

export async function crearSala(juego, estado) {
  try {
    return await conLimite((async () => {
      const yo = await sesion();
      await limpiarViejas();
      for (let i = 0; i < 5; i++) {
        const codigo = nuevoCodigo();
        const ocupada = await get(ref(db, `salas/${codigo}/creada`));
        if (ocupada.val() && Date.now() - ocupada.val() < VENCE_MS) continue;
        await set(ref(db, 'salas/' + codigo), { juego, creada: serverTimestamp(), dueno: yo, estado: JSON.stringify(estado) });
        localStorage.setItem(MIAS, JSON.stringify([...mias(), { codigo, at: Date.now() }]));
        return conectar(codigo, yo);
      }
      throw fallo('red');
    })());
  } catch (e) { throw traducir(e); }
}

export async function abrirSala(codigo, juego) {
  try {
    return await conLimite((async () => {
      const yo = await sesion();
      const j = (await get(ref(db, `salas/${codigo}/juego`))).val();
      if (!j) throw fallo('no-existe');
      if (j !== juego) throw fallo('otro-juego');
      return conectar(codigo, yo);
    })());
  } catch (e) { throw traducir(e); }
}

function conectar(codigo, yo) {
  const base = `salas/${codigo}`, estadoRef = ref(db, base + '/estado'), aquiRef = ref(db, `${base}/presentes/${yo}`);
  const bajas = [];
  return {
    codigo, yo,
    escuchar({ estado, presentes, conexion }) {
      bajas.push(onValue(estadoRef, s => estado?.(s.val() ? JSON.parse(s.val()) : null)));
      bajas.push(onValue(ref(db, base + '/presentes'), s => presentes?.(Object.keys(s.val() || {}))));
      bajas.push(onValue(ref(db, '.info/connected'), s => {
        const ok = !!s.val();
        // Al reconectar hay que volver a anunciarse: Firebase borró la marca cuando se cayó la señal.
        if (ok) onDisconnect(aquiRef).remove().then(() => set(aquiRef, true)).catch(() => {});
        conexion?.(ok);
      }));
    },
    async actuar(fn) {
      try {
        const r = await runTransaction(estadoRef, txt => {
          if (txt === null) return null; // todavía no ha llegado el valor: Firebase vuelve a llamar
          const nuevo = fn(JSON.parse(txt));
          return nuevo ? JSON.stringify(nuevo) : undefined;
        });
        return r.committed;
      } catch (e) { throw traducir(e); }
    },
    cerrar() {
      bajas.splice(0).forEach(f => f());
      onDisconnect(aquiRef).cancel().catch(() => {});
      return remove(aquiRef).catch(() => {});
    },
  };
}
