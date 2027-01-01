import { checkDataHeader, checkHdHeader, openArchive } from "./archive.mjs";
import { openAudio } from "./audio.mjs";
import { clickSound, launcherClicks, voiceIndex, voiceLanguages } from "./click.mjs";
import { draftPrefix, pendingProfiles } from "./pending.mjs";
import { connectGoogle, makeDraft } from "./cloud.mjs";
import { onlineFiles, withOnlineSession } from "./online-files.mjs";
import { newsSince, newsTitle } from "./news.mjs";
import { recentActions } from "./report.mjs";
import { disablePush, enablePush, pushAccount, pushConfig, pushSupported } from "./push.mjs";
import { elegido, enIngles, poner, t } from "./idioma.mjs";
import createJoey from "./joey.mjs";

/* Idioma de los menús: se pregunta la primera vez (pedido del usuario, 31/12/2026). El juego lo lee y lo cambia en interfaz.txt */
const interfaceLanguage = document.querySelector("#interface"), askLanguage = document.querySelector("#ask-language");
poner(elegido() ?? "es", false);
interfaceLanguage.value = enIngles() ? "en" : "es";
/* Un solo idioma del juego: launcher, menús y cartas (pedido del usuario, 1/1/2027). Las cartas en otro idioma se eligen en Opciones, dentro del juego */
const cardsKey = "joey-web:cartas";
function cardsFollow() {
    language.value = enIngles() ? "e" : "s";
    saveOptions();
    try { localStorage.setItem(cardsKey, "1"); } catch { /* Almacenamiento no disponible. */ }
}
interfaceLanguage.addEventListener("change", () => { poner(interfaceLanguage.value); cardsFollow(); });
if (Date.now() >= 1798772400000) document.querySelector(".beta").textContent = "BETA PÚBLICA";
if (!elegido()) {
    askLanguage.addEventListener("cancel", event => event.preventDefault());
    askLanguage.addEventListener("close", () => {
        const en = askLanguage.returnValue === "en";
        poner(en ? "en" : "es"); interfaceLanguage.value = en ? "en" : "es";
        cardsFollow();
    });
    askLanguage.showModal();
}

const engineStatus = document.querySelector("#engine-status");
const versionLabel = document.querySelector("#version");
const versionButton = document.querySelector("#check-version");
const fileStatus = document.querySelector("#file-status");
const fileInput = document.querySelector("#game-data");
const startButton = document.querySelector("#start-duel");
const startWhy = document.querySelector("#start-why");
const whyDialog = document.querySelector("#why");
const whyText = document.querySelector("#why-text");
const whyAction = document.querySelector("#why-action");
const launcher = document.querySelector("main");
const board = document.querySelector("#board");
const duelStatus = document.querySelector("#duel-status");
const duelLoading = document.querySelector("#duel-loading");
const loadingMessage = document.querySelector("#loading-message");
const fps60 = document.querySelector("#fps60");
const speed = document.querySelector("#speed");
const language = document.querySelector("#language");
const fullscreen = document.querySelector("#fullscreen");
const touch = matchMedia("(pointer: coarse)");
const portrait = matchMedia("(pointer: coarse) and (orientation: portrait)");
const installation = document.querySelector("#installation");
const install = document.querySelector("#install");
const installSteps = document.querySelector("#install-steps");
const installAgain = document.querySelector("#install-again");
const installKey = "joey-instalar-despues";
const installed = ["standalone", "fullscreen", "minimal-ui"].some(mode => matchMedia(`(display-mode: ${mode})`).matches) || navigator.standalone === true;
let installPrompt;
/* En iPhone y iPad la web no puede abrir el aviso de instalación: solo se pueden mostrar los pasos. */
function installGuide() {
    const agent = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1))
        return ["Tocá el botón Compartir del navegador.", "Elegí «Agregar a inicio».", "Abrí Joey desde el ícono nuevo y elegí ahí tus archivos."];
    if (/Android/.test(agent))
        return ["Abrí el menú del navegador (los tres puntos).", "Elegí «Instalar aplicación» o «Agregar a la pantalla principal»."];
    if (/Macintosh/.test(agent) && /Safari/.test(agent) && !/Chrome|Chromium/.test(agent))
        return ["En la barra de menús, abrí Archivo.", "Elegí «Agregar al Dock»."];
    if (/Chrome|Edg\//.test(agent))
        return ["Tocá el ícono de instalar, a la derecha de la barra de direcciones. También está en el menú de los tres puntos."];
    return null;
}
function showInstall(open) {
    const steps = installPrompt ? null : installGuide();
    const available = !installed && Boolean(installPrompt || steps);
    installation.hidden = !(available && open);
    installAgain.hidden = !(available && !open);
    install.hidden = !installPrompt;
    installSteps.hidden = !steps;
    installSteps.replaceChildren(...(steps ?? []).map(text => Object.assign(document.createElement("li"), { textContent: text })));
    document.querySelector("#install-why").textContent = touch.matches
        ? "Queda con su ícono en la pantalla de inicio y se juega sin la barra del navegador, con más lugar para el campo."
        : "Queda con su ícono, como un programa más, y se abre en su propia ventana.";
}
/* «Ahora no» lo guarda por una semana; el botón chico queda siempre. */
function installPostponed() {
    try { return Date.now() < Number(localStorage.getItem(installKey)); } catch { return false; }
}
let installOpen = !installPostponed();
showInstall(installOpen);
window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    showInstall(installOpen);
});
install.addEventListener("click", async () => {
    const event = installPrompt;
    if (!event) return;
    installPrompt = null;
    await event.prompt().catch(() => {});
    showInstall(installOpen);
});
document.querySelector("#install-later").addEventListener("click", () => {
    installOpen = false;
    try { localStorage.setItem(installKey, String(Date.now() + 7 * 864e5)); } catch { /* Almacenamiento no disponible. */ }
    showInstall(false);
    document.querySelector("#install-show").focus();
});
document.querySelector("#install-show").addEventListener("click", () => { installOpen = true; showInstall(true); installation.scrollIntoView({ block: "nearest" }); });
window.addEventListener("appinstalled", () => { installation.hidden = installAgain.hidden = true; });
const assetNames = ["data.dat", "voice.dat", "hd.dat"];
const assetStatuses = ["data", "voice", "hd"].map((name) => document.querySelector(`#${name}-status`));
const archives = [null, null, null];
const storedFiles = new Set();
const pendingFiles = new Set();
const forgetFiles = document.querySelector("#forget-files");
const storageStatus = document.querySelector("#storage-status");
const storageFolder = "joey-web-files";
let storageRoot;
const releaseDirectory = new URL("./", import.meta.url);
/* Link a un torneo (?torneo=XXXXXX): se le pasa al juego la primera vez que se abre. Solo ese código. */
const linkCode = new URLSearchParams(location.search).get("torneo") ?? "";
let tournament = /^[A-Z]{6}$/.test(linkCode) ? linkCode : null;
const publicVersion = /\/(\d+\.\d+\.\d+)\/$/.exec(releaseDirectory.pathname)?.[1];
// Una versión local o un navegador sin caché siguen usando la red.
if (publicVersion && window.isSecureContext && "serviceWorker" in navigator) {
    try {
        navigator.serviceWorker.register(new URL("sw.js",releaseDirectory),{
            scope:releaseDirectory.href,updateViaCache:"none"
        }).catch(()=>{});
    } catch { /* almacenamiento bloqueado */ }
}
const news = document.querySelector("#news");
const newsContent = document.querySelector("#news-content");
const settingsKey = "joey-launcher-opciones";
const cloudStatus = document.querySelector("#cloud-status");
const accountName = document.querySelector("#account-name");
const googleLogin = document.querySelector("#google-login");
const googleLogout = document.querySelector("#google-logout");
const cloudRetry = document.querySelector("#cloud-retry");
const returnLauncher = document.querySelector("#return-launcher");
const chatCompose = document.querySelector("#chat-compose");
const chatField = document.querySelector("#chat-text");
const drafts = pendingProfiles(() => localStorage);
let cloud;
let connecting = false;
let player;
let sessionKnown = false;
let accountBusy = false;
let accountReady = false;
let gameRunning = false;
let filesBusy = false;
let storageBusy = false;
let exitRequested = false;
let currentCommit;
let updateUrl;
let chatEdit = null;

chatField.addEventListener("input", () => { chatEdit = { text: chatField.value, send: false }; });
chatCompose.addEventListener("submit", (event) => {
    event.preventDefault();
    chatEdit = { text: chatField.value, send: true };
});
for (const event of ["keydown", "keypress", "keyup"]) chatCompose.addEventListener(event, (e) => e.stopPropagation());

const report = recentActions();
const reportLink = document.querySelector("#report-link");
function logAction(key) {
    report.add(key);
    reportLink.href = report.link(publicVersion, touch.matches);
}
logAction("load");
document.addEventListener("click", event => logAction(event.target.id), true);
fileInput.addEventListener("change", () => logAction("game-data"));

function bindOnlineFiles(game, owner) {
    const write = onlineFiles(game.FS, owner.uid), chosen = "/joey-web/interfaz.txt";
    const voices = "/joey-web/voces_idioma.txt";
    game.FS.writeFile(chosen, enIngles() ? "en\n" : "es\n");
    if (savedVoice()) game.FS.writeFile(voices, savedVoice() + "\n");
    const save = () => {
        if (player !== owner) return true;
        try {
            const now = game.FS.readFile(chosen, { encoding: "utf8" }).trim();
            if (now !== interfaceLanguage.value && (now === "es" || now === "en")) { poner(now); interfaceLanguage.value = now; cardsFollow(); }
        } catch { /* Sin archivo: queda el elegido. */ }
        try {                                           /* las cartas, si se cambiaron en Opciones: valen al volver a abrir */
            const cards = game.FS.readFile("/joey-web/textos_idioma.txt", { encoding: "utf8" })[0];
            if (cards !== language.value && Array.from(language.options).some((item) => item.value === cards)) { language.value = cards; saveOptions(); }
        } catch { /* No se cambiaron. */ }
        try {
            const voice = game.FS.readFile(voices, { encoding: "utf8" })[0];
            if (voice !== savedVoice()) { keepVoice(voice); if (Array.from(voiceLanguage.options).some((item) => item.value === voice)) voiceLanguage.value = voice; }
        } catch { /* No se cambió. */ }
        const ok = write();
        return ok || !game.FS.readdir("/joey-web").includes("repeticiones.txt");
    };
    game.onlineSaved = () => player === owner && write();
    const timer = setInterval(save, 1000);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
        clearInterval(timer);
        window.removeEventListener("pagehide", save);
        document.removeEventListener("visibilitychange", save);
        return save();
    };
}

document.querySelector("#fullscreen-option").hidden = !document.fullscreenEnabled;

try {
    const settings = JSON.parse(localStorage.getItem(settingsKey));
    if (settings) {
        // velocidad: 100..200; los ajustes anteriores guardaban la casilla "speedy" (x2)
        const saved = String(settings.velocidad ?? (settings.speedy ? 200 : 100));
        if (Array.from(speed.options).some((item) => item.value === saved)) speed.value = saved;
        fps60.checked = settings.fps60 !== false;
        fullscreen.checked = Boolean(settings.fullscreen);
        if (Array.from(language.options).some((item) => item.value === settings.language)) language.value = settings.language;
    }
    /* quien eligió inglés en la 0.1.85 quedó con las cartas en castellano: se corrige una sola vez */
    if (elegido() && !localStorage.getItem(cardsKey)) {
        if (enIngles() && language.value === "s") cardsFollow();
        else localStorage.setItem(cardsKey, "1");
    }
} catch { /* En modo privado se conservan los valores durante esta sesión. */ }

function syncOptions() {
    fps60.disabled = Number(speed.value) > 100;
}
function saveOptions() {
    try { localStorage.setItem(settingsKey, JSON.stringify({ velocidad: Number(speed.value), speedy: speed.value === "200",
        fps60: fps60.checked, fullscreen: fullscreen.checked, language: language.value })); } catch { /* Almacenamiento no disponible. */ }
}
syncOptions();
// la velocidad cambiada en Opciones, dentro del juego, es la que muestra el launcher
window.addEventListener("joey-velocidad", (event) => {
    speed.value = String(event.detail);
    syncOptions();
    saveOptions();
});
for (const option of [speed, fps60, fullscreen, language]) {
    option.addEventListener("change", () => {
        syncOptions();
        saveOptions();
    });
}

const newsUrl = () => "https://raw.githubusercontent.com/mdallagata/joey-releases/main/" + (enIngles() ? "novedades_en.txt" : "novedades.txt");
const newsSeenKey = "joey-novedades-vistas";

async function readNews() {
    const response = await fetch(newsUrl(), { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudieron cargar las novedades.");
    return (await response.text()).trim();
}

function rememberNews(text) {
    const title = newsTitle(text);
    if (title) try { localStorage.setItem(newsSeenKey, title); } catch { /* Almacenamiento no disponible. */ }
}

document.querySelector("#show-news").addEventListener("click", async () => {
    newsContent.textContent = t("Cargando las novedades…");
    news.showModal();
    try {
        const text = await readNews();
        newsContent.textContent = text || t("Todavía no hay novedades.");
        rememberNews(text);
    } catch {
        newsContent.textContent = t("No se pudieron cargar las novedades. Probá de nuevo.");
    }
});

/* Al entrar se muestran solas las versiones publicadas desde la última visita. En la primera visita solo se anota. */
async function showNewsSinceLastVisit() {
    let seen, returning;
    try {
        seen = localStorage.getItem(newsSeenKey);
        returning = seen !== null || localStorage.getItem(settingsKey) !== null;
    } catch { return; }
    let text;
    try { text = await readNews(); } catch { return; }
    const recent = returning ? newsSince(text, seen) : "";
    if (recent) {
        if (gameRunning || document.querySelector("dialog[open]")) return;
        newsContent.textContent = recent;
        news.showModal();
    }
    rememberNews(text);
}
showNewsSinceLastVisit();

async function verifyFile(kind, file) {
    if (file.size > 0xffffffff) throw new Error("El archivo supera el tamaño admitido.");
    await (kind === 2 ? checkHdHeader(file) : checkDataHeader(file));
}

/* Voces: las que trae Voice.dat. Con una sola no se pregunta (los doblajes de fans usan la carpeta de inglés). El juego la lee y la cambia en voces_idioma.txt */
const voiceLanguage = document.querySelector("#voice-language"), voiceKey = "joey-web:voces";
const voiceNames = { e: "English", s: "Español", g: "Deutsch", f: "Français", i: "Italiano", j: "日本語" };
function savedVoice() { try { return localStorage.getItem(voiceKey); } catch { return null; } }
function keepVoice(letter) { try { localStorage.setItem(voiceKey, letter); } catch { /* Almacenamiento no disponible. */ } }
const clicks = launcherClicks(document.querySelector("main").parentElement, { volume() {
    try { return Number(JSON.parse(localStorage.getItem("joey-web:online:" + player.uid + ":volumen.txt")).split(" ")[1]) / 100 || 0; } catch { return 0.3; }
} });
voiceLanguage.addEventListener("change", () => keepVoice(voiceLanguage.value));
async function readVoices(file) {
    let entries = [];
    try { entries = file ? await voiceIndex(file) : []; } catch { /* Sin índice, el launcher queda mudo. */ }
    if (archives[1] !== file) return;
    const letters = voiceLanguages(entries);
    voiceLanguage.replaceChildren(...letters.map(letter => new Option(voiceNames[letter], letter)));
    voiceLanguage.value = [savedVoice(), "s", "e", letters[0]].find(letter => letters.includes(letter)) ?? "";
    document.querySelector("#voice-option").hidden = letters.length < 2;
    try { clicks.use(entries.length ? await clickSound(file, entries) : null); } catch { clicks.use(null); }
}

function showFile(kind, file) {
    if (kind === 1) void readVoices(file);
    archives[kind] = file;
    assetStatuses[kind].textContent = file ? "Encontrado" : kind === 0 ? "Falta" : "Opcional";
    assetStatuses[kind].toggleAttribute("data-ready", Boolean(file));
}

/* Por qué no se puede abrir el juego, en orden: lo primero que falta. `action` es el botón que lo resuelve. */
function whyBlocked() {
    if (gameRunning) return { text: "El juego ya está abierto." };
    if (filesBusy) return { text: "Estamos leyendo los archivos del juego. Esperá unos segundos." };
    if (!archives[0]) return { text: "Falta el archivo data.dat. Elegilo de la carpeta de tu juego.", action: "Elegir archivos", run: () => fileInput.click() };
    if (!cloud && connecting) return { text: "Nos estamos conectando con Google. Esperá unos segundos." };
    if (!cloud) return { text: "No se pudo conectar con Google. Revisá tu conexión a internet.", action: "Reintentar", run: () => void openCloud() };
    if (accountBusy) return { text: player ? "Estamos buscando tu partida en la nube. Esperá unos segundos." : "Terminá de elegir tu cuenta de Google." };
    if (!sessionKnown) return { text: "Estamos buscando tu cuenta. Esperá unos segundos." };
    if (!player) return { text: "Entrá con tu cuenta de Google para jugar.", action: "Entrar con Google", run: () => googleLogin.click() };
    if (!accountReady) return { text: cloudStatus.textContent, action: "Reintentar", run: () => cloudRetry.click() };
    return null;
}

function showBlocked() {
    const why = whyBlocked();
    startButton.setAttribute("aria-disabled", String(Boolean(why)));
    startWhy.textContent = why && !gameRunning ? why.text : "";
    if (!whyDialog.open) return;
    if (!why) { whyDialog.close(); return; }
    whyText.textContent = why.text;
    whyAction.hidden = !why.action;
    whyAction.textContent = why.action ?? "";
}
whyAction.addEventListener("click", () => {
    const why = whyBlocked();
    whyDialog.close();
    why?.run?.();
});

function updateFileControls(busy = filesBusy) {
    filesBusy = busy;
    fileInput.disabled = busy || storageBusy || gameRunning;
    showBlocked();
    forgetFiles.disabled = busy || storageBusy || gameRunning;
    forgetFiles.hidden = storedFiles.size === 0;
}

async function restoreFiles() {
    if (!navigator.storage?.getDirectory || !globalThis.FileSystemFileHandle?.prototype.createWritable) return;
    updateFileControls(true);
    try {
        storageRoot = await navigator.storage.getDirectory();
        document.querySelector("#saved-files").hidden = false;
        const folder = await storageRoot.getDirectoryHandle(storageFolder);
        for (const [kind, name] of assetNames.entries()) {
            try {
                const handle = await folder.getFileHandle(name);
                storedFiles.add(kind);
                const file = await handle.getFile();
                await verifyFile(kind, file);
                showFile(kind, file);
            } catch (error) {
                if (error.name !== "NotFoundError") storageStatus.textContent = "Volvé a elegir los archivos guardados que no aparezcan como encontrados.";
            }
        }
        if (storedFiles.size) storageStatus.textContent = "Recuperamos los archivos guardados en este navegador.";
    } catch (error) {
        if (error.name !== "NotFoundError" && storageRoot) storageStatus.textContent = "No pudimos leer los archivos guardados.";
    } finally {
        updateFileControls(false);
    }
}
void restoreFiles();

async function requestPersistentStorage() {
    try {
        await navigator.storage?.persist?.();
    } catch { /* El navegador puede denegar la persistencia sin bloquear la copia. */ }
}

async function rememberPendingFiles() {
    if (!storageRoot || pendingFiles.size === 0) return;
    storageBusy = true;
    storageStatus.textContent = "Guardando una copia local de los archivos…";
    updateFileControls();
    await requestPersistentStorage();
    try {
        const folder = await storageRoot.getDirectoryHandle(storageFolder, { create: true });
        for (const kind of [...pendingFiles]) {
            const handle = await folder.getFileHandle(assetNames[kind], { create: true });
            await archives[kind].stream().pipeTo(await handle.createWritable());
            storedFiles.add(kind);
            pendingFiles.delete(kind);
        }
        storageStatus.textContent = "Archivos recordados en este navegador. La próxima visita los recupera automáticamente.";
    } catch {
        storageStatus.textContent = "No se pudo guardar la copia local. Los archivos se usan en esta sesión; volvé a elegirlos para reintentar.";
    } finally {
        storageBusy = false;
        updateFileControls();
    }
}

forgetFiles.addEventListener("click", async () => {
    updateFileControls(true);
    try {
        await storageRoot.removeEntry(storageFolder, { recursive: true });
        for (const kind of storedFiles) {
            if (!pendingFiles.has(kind)) showFile(kind, null);
        }
        storedFiles.clear();
        storageStatus.textContent = "Copias guardadas eliminadas de este navegador. Los archivos elegidos siguen disponibles en esta sesión.";
    } catch {
        storageStatus.textContent = "No se pudieron quitar las copias guardadas. Volvé a intentar.";
    } finally {
        updateFileControls(false);
    }
});

fileInput.addEventListener("change", async () => {
    const files = Array.from(fileInput.files);
    if (!files.length) return;
    fileInput.value = "";
    updateFileControls(true);
    fileStatus.textContent = "Comprobando archivos…";
    const messages = [];
    for (const file of files) {
        const kind = assetNames.indexOf(file.name.toLowerCase());
        if (kind < 0) {
            messages.push(`No se reconoce ${file.name}.`);
            continue;
        }
        try {
            await verifyFile(kind, file);
            showFile(kind, file);
            pendingFiles.add(kind);
        } catch (error) {
            if (!archives[kind]) assetStatuses[kind].textContent = "Archivo inválido";
            messages.push(`${file.name} · ${error.message}`);
        }
    }
    fileStatus.textContent = messages.join(" ");
    updateFileControls(false);
    if (pendingFiles.size) void rememberPendingFiles();
});

function updateAccountControls() {
    googleLogin.hidden = Boolean(player);
    googleLogin.disabled = !cloud || accountBusy;
    googleLogout.hidden = !player;
    googleLogout.disabled = accountBusy;
    accountName.hidden = !player;
    accountName.textContent = player?.email ?? "";
    cloudRetry.disabled = accountBusy;
    updateFileControls();
}

function loadProfile(owner) {
    return drafts.load(owner, cloud, () => player === owner);
}

function showProfile(snapshot) {
    accountReady = true;
    cloudRetry.hidden = true;
    if (snapshot.profile === null) {
        cloudStatus.textContent = "Tu cuenta está lista. La campaña empieza desde cero.";
        return;
    }
    const level = /^nivel=(\d+)/m.exec(snapshot.profile)?.[1];
    const wins = /^victorias=(\d+)/m.exec(snapshot.profile)?.[1] ?? "0";
    cloudStatus.textContent = `Partida sincronizada · Nivel ${level} · Victorias ${wins}`;
}

async function syncAccount() {
    if (!player || accountBusy || gameRunning) return;
    const owner = player;
    accountBusy = true;
    cloudStatus.textContent = "Buscando tu partida en la nube…";
    updateAccountControls();
    try {
        const snapshot = await loadProfile(owner);
        if (player === owner) showProfile(snapshot);
    } catch (error) {
        if (player === owner) {
            accountReady = false;
            cloudStatus.textContent = error.message;
            cloudRetry.hidden = false;
        }
    } finally {
        if (player === owner) {
            accountBusy = false;
            updateAccountControls();
        }
    }
}

function changeAccount(user) {
    player = user;
    sessionKnown = true;
    accountReady = false;
    accountBusy = false;
    cloudRetry.hidden = true;
    if (user && cloud) void syncAccount();
    else cloudStatus.textContent = user ? "Buscando tu partida…" : "Usá la misma cuenta de Google que en las otras versiones.";
    updateAccountControls();
    queuePush(refreshPush);
}

/* Avisos con el juego cerrado. Todo va en fila para que cerrar sesión no se cruce con una activación. */
const pushToggle = document.querySelector("#push-toggle");
const pushStatus = document.querySelector("#push-status");
let pushSettings;
let pushActive = false;
let pushQueue = Promise.resolve();

function queuePush(task) {
    if (!publicVersion || !pushSupported()) return;
    pushQueue = pushQueue.then(task).catch((error) => {
        console.warn("Avisos:", error);
        pushStatus.textContent = "No se pudieron cambiar los avisos. Volvé a intentar.";
    }).finally(() => {
        pushToggle.hidden = !player || !(pushActive || pushSettings);
        pushToggle.disabled = false;
        pushToggle.textContent = pushActive ? "Desactivar avisos" : "Activar avisos";
    });
}

function registerPush(owner) {
    return enablePush({ config: pushSettings, uid: owner.uid, idToken: () => cloud.tokenFor(owner), isCurrent: () => player === owner });
}

/* Al entrar se renueva el token: cada versión publicada tiene su propio service worker. */
async function refreshPush() {
    const owner = player;
    const saved = await pushAccount();
    pushStatus.textContent = "";
    if (saved && saved !== owner?.uid) await disablePush();
    pushActive = Boolean(owner) && saved === owner.uid && Notification.permission === "granted";
    if (!owner) return;
    pushSettings ??= await pushConfig().catch(() => null);
    /* Sin conexión sigue valiendo el registro anterior. */
    if (pushActive && pushSettings && cloud) await registerPush(owner).catch((error) => console.warn("Avisos:", error));
}

pushToggle.addEventListener("click", async () => {
    const owner = player;
    pushToggle.disabled = true;
    if (pushActive) {
        queuePush(async () => {
            await disablePush();
            pushActive = false;
            pushStatus.textContent = "Avisos desactivados en este dispositivo.";
        });
        return;
    }
    const permission = await Notification.requestPermission();
    queuePush(async () => {
        if (permission !== "granted") {
            pushStatus.textContent = "El navegador no dio permiso. Podés cambiarlo en los ajustes del sitio.";
            return;
        }
        if (!owner || player !== owner) return;
        pushActive = await registerPush(owner);
        if (pushActive) pushStatus.textContent = "Avisos activados en este dispositivo.";
    });
});

async function openCloud() {
    if (connecting) return;
    connecting = true;
    cloudRetry.hidden = true;
    cloudStatus.textContent = "Conectando con Google…";
    showBlocked();
    try {
        cloud = await connectGoogle(changeAccount);
        updateAccountControls();
        if (player) {
            void syncAccount();
            queuePush(refreshPush);
        }
    } catch {
        cloudStatus.textContent = "No se pudo conectar con Google. Revisá tu conexión y volvé a intentar.";
        cloudRetry.hidden = false;
    } finally {
        connecting = false;
        showBlocked();
    }
}
void openCloud();

googleLogin.addEventListener("click", async () => {
    accountBusy = true;
    cloudStatus.textContent = "Eligiendo cuenta de Google…";
    updateAccountControls();
    try {
        await cloud.signIn();
    } catch (error) {
        cloudStatus.textContent = error.code === "auth/popup-blocked"
            ? "Habilitá las ventanas emergentes para entrar con Google."
            : "No se completó el acceso con Google. Volvé a intentar.";
        accountBusy = false;
        updateAccountControls();
    }
});

googleLogout.addEventListener("click", async () => {
    accountBusy = true;
    updateAccountControls();
    try {
        await cloud.signOut();
    } catch {
        cloudStatus.textContent = "No se pudo cerrar la sesión. Volvé a intentar.";
        accountBusy = false;
        updateAccountControls();
    }
});

cloudRetry.addEventListener("click", () => {
    if (cloud) void syncAccount(); else void openCloud();
});
window.addEventListener("online", () => {
    if (cloud) void syncAccount(); else void openCloud();
});

returnLauncher.addEventListener("click", () => {
    exitRequested = true;
});

function newDraftKey() {
    const id = globalThis.crypto?.randomUUID?.() ??
        Array.from(globalThis.crypto?.getRandomValues?.(new Uint8Array(16)) ?? [], (byte) => byte.toString(16).padStart(2, "0")).join("");
    return Date.now() + ":" + (id || Math.random().toString(16).slice(2));
}

/* Foto de perfil encima del juego. Misma dirección que esta página: comparte la sesión y no abre otra ventana (Safari la bloquea). */
const photo = document.querySelector("#photo");
const photoFrame = document.querySelector("#photo-frame");
window.joeyFoto = (uid) => {
    if (!photo.showModal) return 0;
    photoFrame.src = `/joey-login/?foto=1&dentro=1&uid=${encodeURIComponent(uid)}${enIngles() ? "&lang=en" : ""}`;
    if (!photo.open) photo.showModal();
    return 1;
};
photo.addEventListener("close", () => {
    photoFrame.src = "about:blank";
    document.querySelector("#canvas")?.focus();
});
window.addEventListener("message", (event) => {
    if (event.origin === location.origin && event.source === photoFrame.contentWindow && event.data?.joeyFoto === "lista") {
        setTimeout(() => photo.close(), 900);
    }
});

startButton.addEventListener("click", async () => {
    if (whyBlocked()) {
        if (!whyDialog.showModal) return;
        if (!whyDialog.open) whyDialog.showModal();
        showBlocked();
        return;
    }
    const owner = player;
    gameRunning = true;
    updateAccountControls();
    const audio = archives[1] ? openAudio() : null;
    try {
        const started = await withOnlineSession(owner.uid, () => runGame(owner, audio));
        if (!started) {
            audio?.close();
            fileStatus.textContent = "Esta cuenta está jugando en otra pestaña de Joey. Volvé a esa pestaña o cerrá el juego ahí.";
        }
    } catch (error) {
        audio?.close();
        fileStatus.textContent = error.message;
    } finally {
        gameRunning = false;
        updateFileControls();
    }
});

async function runGame(owner, audio) {
    let previousKey;
    const canvas = document.querySelector("#canvas");
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    launcher.hidden = true;
    board.hidden = false;
    duelStatus.textContent = "";
    loadingMessage.textContent = "Recuperando tu partida…";
    duelLoading.hidden = false;
    returnLauncher.hidden = true;
    exitRequested = false;
    canvas.focus();
    if (fullscreen.checked && document.fullscreenEnabled) board.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    let storedLocally = true;
    let failure = "";
    let releaseOnlineFiles;

    function duelState(state, message) {
        if (state === 2) loadingMessage.textContent = message;
        else if (state === 3) {
            duelLoading.hidden = true;
            returnLauncher.hidden = false;
            duelStatus.textContent = "";
        } else if (state === 1) duelStatus.textContent = "Duelo en curso";
        else if (state === 5) duelStatus.textContent = "Partida guardada";
        else if (state < 0) failure = message;
    }

    try {
        const [snapshot, { default: createDuel }] = await Promise.all([loadProfile(owner), import("./duel.mjs")]);
        if (player !== owner) throw new Error("La cuenta cambió. Volvé a iniciar el duelo.");
        const game = await createDuel({
            archives: archives.map((file, index) => file && openArchive(file, touch.matches ? [16, 3, 12][index] : 32)),
            audio,
            portrait,
            touch,
            canvas,
            nube: cloud.nube,
            chatKeyboard(open, text) {
                if (!touch.matches && open) return;
                chatEdit = null;
                chatCompose.hidden = !open;
                chatField.value = open ? text : "";
                if (open) chatField.focus();
                else if (board.contains(document.activeElement)) canvas.focus();
            },
            chatText() {
                const edit = chatEdit;
                chatEdit = null;
                return edit;
            },
            duelState,
            initialProfile: snapshot.profile,
            profileSaved: (text) => {
                // Claves inmutables: otra pestaña puede estar confirmando el guardado anterior.
                const key = draftPrefix(owner) + newDraftKey();
                storedLocally = drafts.save(key, makeDraft(text, snapshot), previousKey);
                previousKey = key;
            },
            consumeExit: () => {
                const requested = player !== owner ? 2 : Number(exitRequested);
                exitRequested = false;
                return requested;
            },
            noInitialRun: true,
            onAbort: () => duelState(-1, "El navegador interrumpió el duelo. Volvé a intentar."),
        });
        game.FS.mkdir("/joey-web");
        if (publicVersion) game.FS.writeFile("/version.txt", publicVersion);
        if (snapshot.profile !== null) game.FS.writeFile("/joey-web/perfil.txt", snapshot.profile);
        releaseOnlineFiles = bindOnlineFiles(game, owner);
        if (tournament) { game.ccall("joey_web_torneo", null, ["string"], [tournament]); tournament = null; }
        await game.ccall("joey_web_run", "number", ["number", "number", "number"],
            [Number(fps60.checked), Number(speed.value), language.value.charCodeAt(0)], { async: true });
    } catch (error) {
        failure ||= error.message;
    } finally {
        if (releaseOnlineFiles?.() === false && !failure) {
            failure = "No se pudo guardar todo en este navegador. Revisá el espacio disponible y cerrá otras pestañas de Joey.";
        }
        cloud.nube?.reset();
        audio?.close();
        chatCompose.hidden = true;
        chatField.value = "";
        chatEdit = null;
        if (document.fullscreenElement === board) document.exitFullscreen().catch(() => {});
        canvas.replaceWith(canvas.cloneNode());
        board.hidden = true;
        duelLoading.hidden = true;
        returnLauncher.hidden = true;
        duelStatus.textContent = "";
        launcher.hidden = false;
        gameRunning = false;
        if (failure) logAction("failed");
        fileStatus.textContent = failure;
        updateFileControls();
    }

    if (player === owner) {
        await syncAccount();
        if (!storedLocally && !accountReady) {
            cloudStatus.textContent += " La copia pendiente está solo en esta pestaña hasta que se suba.";
        }
        if (!whyBlocked()) startButton.focus();
    } else if (player) void syncAccount();
}

async function readVersion() {
    const response = await fetch(new URL("./build.json", import.meta.url), { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudo leer la versión web.");
    return response.json();
}

versionButton.addEventListener("click", async () => {
    if (updateUrl) {
        location.assign(updateUrl);
        return;
    }
    versionButton.disabled = true;
    engineStatus.textContent = "Buscando actualización…";
    try {
        if (publicVersion) {
            const response = await fetch(new URL("../latest.json", releaseDirectory), { cache: "no-store" });
            if (!response.ok) throw new Error("No se pudo comprobar la versión web.");
            const latest = await response.json();
            if (/^\d+\.\d+\.\d+\/$/.test(latest.path) && latest.path !== `${publicVersion}/`) {
                updateUrl = new URL(`../${latest.path}`, releaseDirectory);
            }
        } else if ((await readVersion()).webCommit !== currentCommit) {
            updateUrl = location.href;
        }
            engineStatus.textContent = updateUrl ? "Hay una versión web nueva." : "Estás al día.";
        if (updateUrl) versionButton.textContent = "Actualizar página";
    } catch (error) {
        engineStatus.textContent = error.message;
    } finally {
        versionButton.disabled = false;
    }
});

try {
    const [joey, build] = await Promise.all([createJoey(), readVersion()]);
    const actual = joey._joey_probe() >>> 0;
    if (!actual || actual !== build.nativeDigest) throw new Error("No se pudo verificar el motor web.");
    currentCommit = build.webCommit;
    versionLabel.textContent = `Web · ${publicVersion || currentCommit.slice(0, 8)}`;
    engineStatus.textContent = "Estás al día.";
    versionButton.disabled = false;
} catch (error) {
    engineStatus.textContent = error.message;
}
