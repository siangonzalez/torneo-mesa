# Torneo de Mesa — guía para Claude

PWA del torneo de juegos de mesa de Sian y su grupo de amigos ("Juegolimpiadas").
Publicada en GitHub Pages: https://siangonzalez.github.io/torneo-mesa/ (se publica sola al hacer push a `main`).
Sian prefiere que Claude haga los cambios, los pruebe y haga commit + push él mismo. Todo en español.

## Estructura

Sin build ni frameworks: HTML + CSS + módulos ES nativos.

- `index.html` — solo markup (pantallas, modales). Los `onclick` llaman funciones `window.X` definidas en `js/app.js`.
- `css/styles.css` — estilo neobrutalista (bordes negros, sombras sólidas, Space Grotesk). Media queries para iPad (≥768px y ≥1100px).
- `js/app.js` — UI, estado y Firebase (Auth + Realtime Database v10.12.0 por CDN).
- Módulos puros con pruebas (sin DOM ni Firebase):
  - `scoring.js` — puntajes ("Rivales vencidos", mejores N partidas), desglose por jugador, ranking general.
  - `sync.js` — diff del estado a escrituras multi-ruta de Firebase, push keys, `encodeKey`/`decodeKey`.
  - `players.js` — cambiar el nombre de un jugador en todo el estado.
  - `table.js` — juegos que tiene cada jugador y juegos disponibles según el anfitrión.
  - `undo.js` — deshacer un borrado (partida, reinicio, torneo cancelado, jugador, juego del catálogo, frase) sobre el estado actual.
  - `padentro.js` — partida guardada de Pa' Dentro (marcador por nombre, retomar, cambiar jugadores o modo, quién toma en las cartas de grupo).
  - `cah.js` — reglas de Cards Against Humanity (manos, rondas, Card Czar, puntos). `cahcartas.js` — textos de las cartas (licencia CC BY-NC-SA 2.0: con crédito y sin cobrar; agregar solo al final). `cahes.js` — la traducción, en el mismo orden y con los mismos espacios `_` (textos editados por Sian: no reescribirlos). Las tarjetas propias de los jugadores se guardan en su celular (`cah_tarjetas`) y viajan en `estado.prop` de la sala, con números desde `PROPIA`.
  - `mesa.js` — reglas de La Mesa Perfecta (mazo de 68, turnos, a qué se le puede jugar cada carta, qué contar de cada jugada). `mesacartas.js` — nombres y frases de las cartas, para editar. `mesadibujos.js` — dibujos propios en SVG. No usar nombres, arte ni textos de juegos comerciales.
  - `revancha.js` — reglas de La Revancha (mazo de 57, rondas, jugadas secretas, habilidades, rivales automáticos). Los números para balancear están en `AJUSTES`, y la salida pareja con 2, 3 o 4 personas, en `VENTAJA`.
  - `salacodigo.js` — código de sala, enlace y QR (usa `vendor/qrcode.js`, MIT, sin modificar).
  - `quotes.js` — frases de jugadores y datos curiosos (pantalla de carga, "Dato curioso").
  - `dice.js` — SVG y valores de los dados.
  - `text.js` — `escHtml` y `cleanName`.
- `sw.js` — service worker (offline). `pa-dentro/` — juego de fiesta aparte, enlazado desde la barra superior.
- `cartas/` — Cards Against Humanity, cada persona en su celular.
- `mesa/` — La Mesa Perfecta, juego de cartas propio para 2 a 6 personas, cada una en su celular. El inicio ya muestra el QR: prepara una sala al abrir (`mesap_previa`) y reutiliza la misma mientras nadie la use. Un iPad o computador puede ser la mesa central (`central`): muestra todo y no ocupa puesto.
- `revancha/` — La Revancha, juego de cartas con los personajes del grupo, de 2 a 6 personas. Pide un código de acceso: los retratos, nombres y textos van cifrados en `datos.bin`. **El repositorio es público**: nunca subir esos datos ni el código sin cifrar, tampoco en pruebas, comentarios o mensajes de commit. Los originales, `cifrar.mjs` y el código están fuera del repo, en `H:\IA\video-skills\himno-mesa\cartas\juego`.
- `js/sala.js` — **salas reutilizables**: conecta varios celulares a la misma partida por Firebase. Para un juego nuevo: `crearSala`/`abrirSala`, `escuchar`, `actuar(fn pura)`; las reglas del juego van en un módulo puro como `cah.js`. Usa sesión anónima en una app de Firebase aparte, sin tocar la sesión del torneo.
- `js/escaner.js` — botón «Escanear el QR» y lector con la cámara para entrar a una sala (`botonEscanear`, `escanearSala`). Usa `vendor/jsQR.js` (Apache 2.0, sin modificar), que se carga solo al escanear. Todo juego nuevo con salas debe ofrecerlo junto al código.
- `js/firebaseconfig.js` — configuración pública de Firebase compartida.
- `database.rules.json` — reglas de RTDB (copia de las publicadas en la consola de Firebase).
- `tests/` — `node --test`.

## Reglas al cambiar algo

1. **Versión**: al publicar, subir la versión en todos los lugares a la vez: `?v=X` en `index.html`, `pa-dentro/index.html`, `cartas/index.html`, `mesa/index.html`, `revancha/index.html`, `js/sala.js`, `js/salacodigo.js`, `js/escaner.js`, `js/cah.js` y `js/mesa.js`, los imports de `js/app.js`, `APP_VERSION` en `sw.js` y `package.json`. `npm test` falla si no coinciden. Un módulo nuevo va también en `SHELL_FILES` de `sw.js`.
2. **Seguridad**: todo texto del usuario pasa por `escHtml` al pintar HTML. Los nombres se pasan a los botones con `data-*` (`this.dataset.pn`), nunca dentro del string del onclick.
3. **Nombres como llave**: el nombre del jugador es la llave en partidas, equipos, archivo, fotos, frases, baño, colecciones y anfitrión. Si se agrega un campo nuevo que guarde nombres, actualizar `renamePlayer` en `players.js` y su prueba.
4. **Claves de Firebase**: los nombres en claves de mapas se codifican con `encodeKey` (tildes, puntos, etc.).
5. Lógica nueva que se pueda probar → módulo puro + prueba en `tests/`. Correr `npm test` antes de cada commit.
6. Probar en navegador a ancho de celular (390px) y de iPad (1180px) antes de publicar.

## Datos (Firebase RTDB, proyecto `torneo-mesa`)

- `torneo_v2` — estado del torneo: `name`, `system`, `bestN`, `_tournamentStarted`, `players` (roster permanente), `activePlayers` (torneo actual), `games` y `archive` (push keys; los viejos son arrays numéricos), `catalog`, `quotes` y `quotesSeeded`, `bathroom` (idas al baño, se reinicia al cerrar), `collections` (juegos de cada jugador), `host` y `tableGames` (casa del torneo actual).
- `bathroom` y `collections` se escriben clave por clave (`MAP_FIELDS` en `sync.js`); los demás campos se escriben completos.
- `torneo_photos/<encodeKey(nombre)>` — fotos en base64.
- `salas/<código>` — partidas en varios celulares: `juego`, `creada`, `dueno`, `estado` (texto JSON) y `presentes/<uid>`. Vencen a las 24 h. Necesitan el acceso «Anónimo» activado en Firebase Authentication y las reglas de `salas` publicadas.
- `torneo` — datos de la v1 (solo lectura).
- Acceso con Google: `allowed/<correo con . → ,>` = true para entrar; `admins/...` para aprobar solicitudes (`requests/<uid>`). Las reglas están publicadas: sin sesión, todo da "Permission denied".
- Nunca usar "Importar JSON" en la raíz de la base de datos desde la consola.

## Puntaje

- Sistema "Rivales vencidos": (2·rivales por debajo + 1) / N × 100. Los que no quedaron en el podio empatan en el último lugar. `balanced` es alias.
- El marcador cuenta las mejores N partidas de cada jugador (por defecto 5).
- Multiplicador por complejidad del juego. Empates comparten puesto.
- Los torneos archivados guardan su `system` y `bestN`; los viejos sin esos campos usan proporcional y todas las partidas.

## Ideas pendientes (no pedidas todavía)

La Mesa Perfecta: modo trago (interruptor). Botón de respaldo/exportar, guardar escrituras offline aunque se cierre la app, timer a pantalla completa, compartir marcador como imagen, reordenar turnos arrastrando, penalización al jugador más lento, transiciones entre pantallas, mostrar quién trajo un juego cuando varios lo tienen.
