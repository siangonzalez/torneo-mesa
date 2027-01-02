// ==================== ESCANEAR EL QR DE UNA SALA ====================
// Abre la cámara dentro de la página y lee el QR de invitación. Sirve para cualquier juego con
// salas: const q = await escanearSala(); if (q) unirse(q.codigo). La imagen no sale del celular.
// El lector (vendor/jsQR.js, Apache 2.0, sin modificar) pesa 250 KB y solo se carga al escanear:
// Safari en iPhone no trae uno propio.
import { leerInvitacion } from './salacodigo.js?v=3.24.0';

const ENCUADRES = [[true, 600], [false, 800], [true, 420]]; // ¿solo el centro?, lado mayor en píxeles
const LECTOR = './vendor/jsQR.js?v=3.24.0';
export const hayCamara = () => !!navigator.mediaDevices?.getUserMedia;

// Botón para la pantalla de inicio. Sin cámara (o sin https) no aparece.
export const botonEscanear = (texto = 'Escanear el QR') => hayCamara()
  ? `<button type="button" data-a="escanear" style="width:100%;display:flex;align-items:center;justify-content:center;gap:10px"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V4a1 1 0 0 1 1-1h4M16 3h4a1 1 0 0 1 1 1v4M21 16v4a1 1 0 0 1-1 1h-4M8 21H4a1 1 0 0 1-1-1v-4M8 8h3v3H8zM14 8h2v2h-2zM8 14h2v2H8zM14 14h2v2h-2z"/></svg>${texto}</button>` : '';

const CSS = `
#escaner{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;background:#000;color:#fff;overflow:hidden;font:700 17px/1.35 "Space Grotesk",system-ui,sans-serif}
#escaner video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#escaner .mira{position:absolute;left:50%;top:44%;width:min(70vw,46vh);aspect-ratio:1;transform:translate(-50%,-50%);border:4px solid #fff;border-radius:22px;box-shadow:0 0 0 200vmax rgba(0,0,0,.5)}
#escaner .pie-qr{position:absolute;inset:auto 0 0;padding:16px 20px calc(20px + env(safe-area-inset-bottom));display:grid;gap:14px;justify-items:center;text-align:center}
#escaner p{margin:0;max-width:420px}
#escaner button{font:inherit;min-height:52px;width:min(100%,420px);color:#000;background:#fff;border:0;border-radius:12px;padding:12px 18px;cursor:pointer}
#escaner button:focus-visible{outline:3px solid #ffd24d;outline-offset:3px}`;

const FALLAS = {
  NotAllowedError: 'No hay permiso para usar la cámara. Actívalo en los ajustes del navegador, o escribe el código de la sala.',
  NotFoundError: 'Este aparato no tiene cámara. Escribe el código de la sala.',
  NotReadableError: 'Otra aplicación está usando la cámara. Ciérrala e intenta otra vez, o escribe el código.',
};

let abierto = false;
// Responde {codigo, clave} al leer una invitación, o null si la persona cierra.
// Si el QR es de otro juego de la plataforma, abre ese juego.
export function escanearSala() {
  if (abierto) return Promise.resolve(null);
  abierto = true;
  const d = document.createElement('dialog');
  d.id = 'escaner';
  d.setAttribute('aria-label', 'Escanear el QR de la sala');
  d.innerHTML = `<style>${CSS}</style><video playsinline muted></video><div class="mira"></div><div class="pie-qr"><p role="status">Abriendo la cámara…</p><button type="button">Mejor escribo el código</button></div>`;
  document.body.append(d);
  d.showModal();
  const video = d.querySelector('video'), di = t => { const p = d.querySelector('p'); if (p.textContent !== t) p.textContent = t; };
  let corriente = null, vivo = true;
  return new Promise(ok => {
    const fin = r => {
      if (!vivo) return;
      vivo = false; abierto = false;
      corriente?.getTracks().forEach(t => t.stop());
      document.removeEventListener('visibilitychange', oculto);
      d.remove(); ok(r);
    };
    const oculto = () => { if (document.hidden) fin(null); }; // no dejar la cámara prendida en segundo plano
    d.addEventListener('close', () => fin(null));
    d.querySelector('button').onclick = () => fin(null);
    (async () => {
      try {
        // El lector se va cargando mientras la persona da el permiso
        const lector = import(LECTOR); lector.catch(() => {});
        corriente = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        if (!vivo) return corriente.getTracks().forEach(t => t.stop());
        document.addEventListener('visibilitychange', oculto);
        video.srcObject = corriente;
        await video.play();
        try { await lector; } catch { return di('No se pudo cargar el lector. Revisa el internet, o escribe el código.'); }
        di('Apunta al QR de la sala.');
        const lienzo = document.createElement('canvas'), ctx = lienzo.getContext('2d', { willReadFrequently: true });
        let vez = 0;
        const mirar = () => {
          if (!vivo) return;
          const w = video.videoWidth, h = video.videoHeight;
          if (w && h) {
            // jsQR falla a veces según el ángulo y el tamaño exactos: cada intento usa otro encuadre
            const [centro, tope] = ENCUADRES[vez++ % ENCUADRES.length], c = Math.min(w, h), sw = centro ? c : w, sh = centro ? c : h, e = Math.min(1, tope / Math.max(sw, sh));
            lienzo.width = Math.round(sw * e); lienzo.height = Math.round(sh * e);
            ctx.drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, lienzo.width, lienzo.height);
            const r = self.jsQR(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height, { inversionAttempts: 'dontInvert' });
            if (r?.data) {
              const q = leerInvitacion(r.data, location.href);
              if (q) {
                try { navigator.vibrate?.(80); } catch {}
                fin(q.otro ? null : q);
                if (q.otro) location.href = q.otro;
                return;
              }
              di('Ese QR no es de una sala. Busca el que muestra la partida.');
            }
          }
          setTimeout(mirar, 60);
        };
        mirar();
      } catch (e) {
        console.warn(e);
        corriente?.getTracks().forEach(t => t.stop());
        di(FALLAS[e.name] || 'No se pudo abrir la cámara. Escribe el código de la sala.');
      }
    })();
  });
}
