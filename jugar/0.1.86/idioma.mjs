/* La página en inglés (pedido del usuario, 31/12/2026). El código sigue en castellano y se traduce al mostrar: un observador cambia los textos y las etiquetas de la
   página cada vez que aparecen. «%» en la tabla es cualquier texto. Es el mismo archivo en joey-login: si se cambia uno, se cambia el otro. */
const EN = {
    "BETA CERRADA": "CLOSED BETA", "BETA PÚBLICA": "PUBLIC BETA",
    "Instalá Joey en este dispositivo": "Install Joey on this device", "Instalar": "Install", "Ahora no": "Not now", "Instalar en este dispositivo": "Install on this device",
    "Queda con su ícono en la pantalla de inicio y se juega sin la barra del navegador, con más lugar para el campo.": "It gets its own icon on your home screen and plays without the browser bar, with more room for the field.",
    "Queda con su ícono, como un programa más, y se abre en su propia ventana.": "It gets its own icon, like any other program, and opens in its own window.",
    "Tocá el botón Compartir del navegador.": "Tap the browser's Share button.", "Elegí «Agregar a inicio».": "Choose “Add to Home Screen”.", "Abrí Joey desde el ícono nuevo y elegí ahí tus archivos.": "Open Joey from the new icon and choose your files there.",
    "Abrí el menú del navegador (los tres puntos).": "Open the browser menu (three dots).", "Elegí «Instalar aplicación» o «Agregar a la pantalla principal».": "Choose “Install app” or “Add to Home screen”.",
    "En la barra de menús, abrí Archivo.": "In the menu bar, open File.", "Elegí «Agregar al Dock».": "Choose “Add to Dock”.",
    "Tocá el ícono de instalar, a la derecha de la barra de direcciones. También está en el menú de los tres puntos.": "Click the install icon at the right of the address bar. It's also in the three-dot menu.",
    "Archivos del juego": "Game files", "Obligatorio": "Required", "Música y voces": "Music and voices", "Imágenes HD": "HD images", "Falta": "Missing", "Opcional": "Optional", "Encontrado": "Found", "Archivo inválido": "Invalid file",
    "Estado de %": "Status of %", "Elegir archivos": "Choose files", "Abrir juego": "Open game", "Quitar copias guardadas": "Remove saved copies", "Opciones": "Options", "Velocidad": "Speed", "Pantalla completa": "Full screen", "Idioma": "Card language", "Idioma de las cartas": "Card language", "Idioma de los menús": "Menu language",
    "Partida en la nube": "Cloud save", "Conectando con Google…": "Connecting to Google…", "Entrar con Google": "Sign in with Google", "Cerrar sesión": "Sign out", "Activar avisos": "Turn on notifications", "Desactivar avisos": "Turn off notifications",
    "Reintentar sincronización": "Retry sync", "Usar la partida de la nube": "Use the cloud save", "Actualizaciones": "Updates", "Comprobando la versión…": "Checking the version…", "Buscar actualización": "Check for updates", "Novedades": "What's new",
    "Algunas escenas tienen luces que parpadean. Si sos sensible a los destellos, jugá con precaución.": "Some scenes have flashing lights. If you are sensitive to them, play with caution.",
    "Reportar un error": "Report a bug", "· Revisá los datos antes de enviar.": "· Check the details before sending.", "Historial de cambios": "Change history", "Listo": "Done", "Todavía no se puede abrir": "It can't open yet", "Cerrar": "Close",
    "Foto de perfil": "Profile photo", "Volver al juego": "Back to the game", "Juego Joey": "Joey game", "Volver al launcher": "Back to the launcher", "Escribí un mensaje": "Write a message", "Mensaje privado": "Private message", "Enviar": "Send", "Cargando el juego": "Loading the game",
    "Cargando las novedades…": "Loading what's new…", "Todavía no hay novedades.": "Nothing new yet.", "No se pudieron cargar las novedades. Probá de nuevo.": "Could not load what's new. Try again.",
    "El juego ya está abierto.": "The game is already open.", "Estamos leyendo los archivos del juego. Esperá unos segundos.": "Reading the game files. Wait a few seconds.",
    "Falta el archivo data.dat. Elegilo de la carpeta de tu juego.": "data.dat is missing. Choose it from your game folder.", "Nos estamos conectando con Google. Esperá unos segundos.": "Connecting to Google. Wait a few seconds.",
    "No se pudo conectar con Google. Revisá tu conexión a internet.": "Could not connect to Google. Check your internet connection.", "Estamos buscando tu partida en la nube. Esperá unos segundos.": "Looking for your cloud save. Wait a few seconds.",
    "Terminá de elegir tu cuenta de Google.": "Finish choosing your Google account.", "Estamos buscando tu cuenta. Esperá unos segundos.": "Looking for your account. Wait a few seconds.", "Entrá con tu cuenta de Google para jugar.": "Sign in with your Google account to play.", "Reintentar": "Retry",
    "Volvé a elegir los archivos guardados que no aparezcan como encontrados.": "Choose again any saved files not shown as found.", "Recuperamos los archivos guardados en este navegador.": "Your saved files were restored from this browser.", "No pudimos leer los archivos guardados.": "Could not read the saved files.",
    "Guardando una copia local de los archivos…": "Saving a local copy of the files…", "Archivos recordados en este navegador. La próxima visita los recupera automáticamente.": "Files remembered in this browser. They load by themselves next time.",
    "No se pudo guardar la copia local. Los archivos se usan en esta sesión; volvé a elegirlos para reintentar.": "Could not save the local copy. The files work for this session; choose them again to retry.",
    "Copias guardadas eliminadas de este navegador. Los archivos elegidos siguen disponibles en esta sesión.": "Saved copies removed from this browser. The chosen files still work in this session.", "No se pudieron quitar las copias guardadas. Volvé a intentar.": "Could not remove the saved copies. Try again.",
    "Comprobando archivos…": "Checking files…", "No se reconoce %.": "% is not recognized.",
    "El archivo elegido no tiene una cabecera % válida.": "The chosen file does not have a valid % header.", "El archivo supera el tamaño admitido.": "The file is too large.", "El índice de % está incompleto o dañado.": "The index of % is incomplete or damaged.",
    "Tu cuenta está lista. La campaña empieza desde cero.": "Your account is ready. The campaign starts from scratch.", "Partida sincronizada · Nivel % · Victorias %": "Save synced · Level % · Wins %", "Buscando tu partida en la nube…": "Looking for your cloud save…", "Buscando tu partida…": "Looking for your save…",
    "Usá la misma cuenta de Google que en las otras versiones.": "Use the same Google account as in the other versions.", "No se pudieron cambiar los avisos. Volvé a intentar.": "Could not change notifications. Try again.", "Avisos desactivados en este dispositivo.": "Notifications are off on this device.",
    "El navegador no dio permiso. Podés cambiarlo en los ajustes del sitio.": "The browser did not allow it. You can change that in the site settings.", "Avisos activados en este dispositivo.": "Notifications are on for this device.",
    "No se pudo conectar con Google. Revisá tu conexión y volvé a intentar.": "Could not connect to Google. Check your connection and try again.", "Eligiendo cuenta de Google…": "Choosing a Google account…", "No se completó el acceso con Google. Volvé a intentar.": "Google sign-in was not completed. Try again.",
    "Habilitá las ventanas emergentes para entrar con Google.": "Allow pop-ups to sign in with Google.",
    "No se pudo cerrar la sesión. Volvé a intentar.": "Could not sign out. Try again.", "¿Descartar las copias pendientes de este navegador y recuperar la partida de la nube?": "Discard this browser's pending copies and load the cloud save?", "No se pudieron quitar todas las copias pendientes. Volvé a intentar.": "Could not remove every pending copy. Try again.",
    "Esta cuenta está jugando en otra pestaña de Joey. Volvé a esa pestaña o cerrá el juego ahí.": "This account is playing in another Joey tab. Go back to that tab or close the game there.", "Recuperando tu partida…": "Restoring your save…", "Cargando el menú principal…": "Loading the main menu…", "Duelo en curso": "Duel in progress", "Partida guardada": "Game saved",
    "% La copia pendiente está solo en esta pestaña hasta que se suba.": "% The pending copy is only in this tab until it uploads.", "Buscando actualización…": "Checking for updates…", "Hay una versión web nueva.": "There's a new web version.", "Estás al día.": "You're up to date.", "Actualizar página": "Update page",
    "La cuenta cambió. Volvé a iniciar el duelo.": "The account changed. Start the duel again.", "La cuenta cambió. Volvé a iniciar sesión.": "The account changed. Sign in again.", "La partida cambió en otro equipo. La copia pendiente quedó en este navegador.": "The save changed on another device. The pending copy stays in this browser.",
    "La partida de la nube tiene una fecha inválida.": "The cloud save has an invalid date.", "La partida guardada tiene un formato inválido.": "The save has an invalid format.", "La partida guardada tiene una fecha inválida.": "The save has an invalid date.", "La partida se está actualizando en otro dispositivo. Volvé a intentar.": "The save is being updated on another device. Try again.",
    "No pudimos cargar el acceso de Google.": "Could not load Google sign-in.", "No pudimos consultar tu partida en la nube.": "Could not check your cloud save.", "No se pudieron cargar las novedades.": "Could not load what's new.", "No se pudo comprobar la versión web.": "Could not check the web version.", "No se pudo leer la versión web.": "Could not read the web version.",
    "No se pudo recuperar la copia pendiente.": "Could not restore the pending copy.", "No se pudo verificar el motor web.": "Could not verify the web engine.", "Sin sesión.": "Not signed in.",
    /* joey-login */
    "Joey port - iniciar sesion": "Joey port - sign in", "Foto de perfil · Joey": "Profile photo · Joey", "Inicia sesion con tu cuenta de Google para guardar tu partida en la nube y usarla en el celular y la computadora.": "Sign in with your Google account to keep your save in the cloud and use it on your phone and computer.",
    "Iniciar sesion con Google": "Sign in with Google", "Vista previa de la foto": "Photo preview", "Arrastrá la foto para encuadrarla y usá el control para acercar.": "Drag the photo to frame it and use the slider to zoom.", "Sacar": "Take it", "Sacar una foto": "Take a photo", "Elegir una imagen": "Choose an image", "Guardar foto": "Save photo", "Quitar foto": "Remove photo", "Cancelar": "Cancel",
    "Proyecto personal de fans.": "A personal fan project.", "Usá la misma cuenta de Google que en el juego. Otros jugadores podrán ver tu foto.": "Use the same Google account as in the game. Other players will be able to see your photo.", "Esta pagina se abre desde el juego (boton Iniciar sesion).": "This page opens from the game (Sign in button).",
    "Abriendo tu foto…": "Opening your photo…", "No se pudo abrir tu foto. Entrá con Google y probá de nuevo.": "Could not open your photo. Sign in with Google and try again.", "Abriendo Google...": "Opening Google...", "Listo, %. Volviendo al juego...": "Done, %. Going back to the game...", "No se pudo iniciar sesion: %": "Could not sign in: %",
    "No se pudo leer esa foto. Si está en la nube, descargala primero al dispositivo.": "Could not read that photo. If it's in the cloud, download it to the device first.", "Esa foto está vacía o todavía no se descargó.": "That photo is empty or hasn't been downloaded yet.",
    "Esa foto está en formato HEIC y este navegador no lo abre. Sacá una foto desde acá o elegí una captura de pantalla.": "That photo is in HEIC format and this browser can't open it. Take a photo here or choose a screenshot.", "No pudimos abrir esa imagen. Probá con otra o sacá una foto desde acá.": "Could not open that image. Try another or take a photo here.",
    "Cuenta de Google": "Google account", "Abriendo la foto…": "Opening the photo…", "El navegador no tiene permiso para usar la cámara.": "The browser isn't allowed to use the camera.", "No se encontró una cámara.": "No camera found.", "Quitando foto…": "Removing photo…", "Guardando foto…": "Saving photo…",
    "Listo. Volvé al juego: la foto se actualiza sola.": "Done. Go back to the game: the photo updates by itself.", "No se pudo cambiar la foto. Probá de nuevo.": "Could not change the photo. Try again."
};
const moldes = Object.keys(EN).filter(k => k.includes("%") && k.length > 3).sort((a, b) => b.length - a.length)
    .map(k => [new RegExp("^" + k.split("%").map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("([\\s\\S]*?)") + "$"), EN[k]]);
export function traducir(texto) {
    const s = texto.trim();
    if (!s) return texto;
    let t = Object.hasOwn(EN, s) ? EN[s] : null;
    if (t === null) for (const [r, en] of moldes) { const m = s.match(r); if (m) { let i = 1; t = en.replace(/%/g, () => traducir(m[i++] ?? "")); break; } }
    if (t === null && /[.!] \S/.test(s) && s.length > 60) { const v = s.split(/(?<=\.) (?=[A-ZÁÉÍÓÚ])/); if (v.length > 1 && v.every(x => Object.hasOwn(EN, x))) t = v.map(x => EN[x]).join(" "); }
    return t === null ? texto : texto.replace(s, () => t);
}
const clave = "joey-web:interfaz", etiquetas = ["placeholder", "aria-label", "title"];
let ingles = false, observador;
const originales = new WeakMap();                       /* nodo -> [castellano, inglés] */
function nodo(n) {
    if (n.nodeType === 3) {
        if (n.parentElement?.closest("[data-sin-traducir], script, style")) return;
        const o = originales.get(n), es = o && o[1] === n.data ? o[0] : n.data, va = ingles ? traducir(es) : es;
        if (va !== n.data) { originales.set(n, [es, va]); n.data = va; }
    } else if (n.nodeType === 1) {
        for (const a of etiquetas) if (n.hasAttribute(a)) { const g = "es" + a.replace("-", ""), va = n.getAttribute(a), es = n.dataset[g] && traducir(n.dataset[g]) === va ? n.dataset[g] : va, q = ingles ? traducir(es) : es; if (q !== va) { n.dataset[g] = es; n.setAttribute(a, q); } }
        n.childNodes.forEach(nodo);
    }
}
export const enIngles = () => ingles;
export const t = s => ingles ? traducir(s) : s;
/** "es", "en" o null si todavía no se eligió */
export function elegido() { try { return localStorage.getItem(clave); } catch { return null; } }
export function poner(cual, guardar = true) {
    ingles = cual === "en"; document.documentElement.lang = ingles ? "en" : "es-AR";
    if (guardar) try { localStorage.setItem(clave, ingles ? "en" : "es"); } catch { /* Almacenamiento no disponible. */ }
    const titulo = document.head.querySelector("title"); if (titulo) nodo(titulo);
    nodo(document.body);
    observador ??= new MutationObserver(v => { for (const m of v) { if (m.type === "childList") m.addedNodes.forEach(nodo); else nodo(m.target); } });
    observador.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: etiquetas });
}
