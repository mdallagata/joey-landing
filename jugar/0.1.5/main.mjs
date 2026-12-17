import { checkDataHeader, checkHdHeader, openArchive } from "./archive.mjs";
import { openAudio } from "./audio.mjs";
import { connectGoogle, makeDraft, profileStamp } from "./cloud.mjs";
import createJoey from "./joey.mjs";

const engineStatus = document.querySelector("#engine-status");
const versionLabel = document.querySelector("#version");
const versionButton = document.querySelector("#check-version");
const fileStatus = document.querySelector("#file-status");
const fileInput = document.querySelector("#game-data");
const startButton = document.querySelector("#start-duel");
const launcher = document.querySelector("main");
const board = document.querySelector("#board");
const duelStatus = document.querySelector("#duel-status");
const duelLoading = document.querySelector("#duel-loading");
const loadingMessage = document.querySelector("#loading-message");
const fps60 = document.querySelector("#fps60");
const speedy = document.querySelector("#speedy");
const language = document.querySelector("#language");
const fullscreen = document.querySelector("#fullscreen");
const touch = matchMedia("(pointer: coarse)");
const portrait = matchMedia("(pointer: coarse) and (orientation: portrait)");
const assetNames = ["data.dat", "voice.dat", "hd.dat"];
const assetStatuses = ["data", "voice", "hd"].map((name) => document.querySelector(`#${name}-status`));
const archives = [null, null, null];
const storedFiles = new Set();
const pendingFiles = new Set();
const saveFiles = document.querySelector("#save-files");
const forgetFiles = document.querySelector("#forget-files");
const storageStatus = document.querySelector("#storage-status");
const storageFolder = "joey-web-files";
let storageRoot;
const releaseDirectory = new URL("./", import.meta.url);
const publicVersion = /\/(\d+\.\d+\.\d+)\/$/.exec(releaseDirectory.pathname)?.[1];
const news = document.querySelector("#news");
const newsContent = document.querySelector("#news-content");
const speedyState = document.querySelector("#speedy-state");
const settingsKey = "joey-launcher-opciones";
const cloudStatus = document.querySelector("#cloud-status");
const accountName = document.querySelector("#account-name");
const googleLogin = document.querySelector("#google-login");
const googleLogout = document.querySelector("#google-logout");
const cloudRetry = document.querySelector("#cloud-retry");
const keepRemote = document.querySelector("#cloud-keep-remote");
const returnLauncher = document.querySelector("#return-launcher");
const leaveCampaign = document.querySelector("#leave-campaign");
const drafts = new Map();
let cloud;
let connecting = false;
let player;
let accountBusy = false;
let accountReady = false;
let campaignRunning = false;
let filesBusy = false;
let exitRequested = false;
let campaignSettled = false;
let currentCommit;
let updateUrl;

document.querySelector("#fullscreen-option").hidden = !document.fullscreenEnabled;

try {
    const settings = JSON.parse(localStorage.getItem(settingsKey));
    if (settings) {
        speedy.checked = Boolean(settings.speedy);
        fps60.checked = settings.fps60 !== false;
        fullscreen.checked = Boolean(settings.fullscreen);
        if (Array.from(language.options).some((item) => item.value === settings.language)) language.value = settings.language;
    }
} catch { /* En modo privado se conservan los valores durante esta sesión. */ }

function syncOptions() {
    speedyState.textContent = speedy.checked ? "Activado" : "Desactivado";
    fps60.disabled = speedy.checked;
}
syncOptions();
for (const option of [speedy, fps60, fullscreen, language]) {
    option.addEventListener("change", () => {
        syncOptions();
        try { localStorage.setItem(settingsKey, JSON.stringify({ speedy: speedy.checked, fps60: fps60.checked,
            fullscreen: fullscreen.checked, language: language.value })); } catch { /* Almacenamiento no disponible. */ }
    });
}

document.querySelector("#show-news").addEventListener("click", async () => {
    newsContent.textContent = "Cargando las novedades…";
    news.showModal();
    try {
        const response = await fetch("https://raw.githubusercontent.com/mdallagata/joey-releases/main/novedades.txt", { cache: "no-store" });
        if (!response.ok) throw new Error("No se pudieron cargar las novedades.");
        newsContent.textContent = (await response.text()).trim() || "Todavía no hay novedades.";
    } catch {
        newsContent.textContent = "No se pudieron cargar las novedades. Probá de nuevo.";
    }
});

async function verifyFile(kind, file) {
    if (file.size > 0xffffffff) throw new Error("El archivo supera el tamaño admitido.");
    await (kind === 2 ? checkHdHeader(file) : checkDataHeader(file));
}

function showFile(kind, file) {
    archives[kind] = file;
    assetStatuses[kind].textContent = file ? "Encontrado" : kind === 0 ? "Falta" : "Opcional";
    assetStatuses[kind].toggleAttribute("data-ready", Boolean(file));
}

function updateFileControls(busy = filesBusy) {
    filesBusy = busy;
    fileInput.disabled = busy || campaignRunning;
    startButton.disabled = busy || !archives[0] || !accountReady || accountBusy || campaignRunning;
    saveFiles.disabled = busy || campaignRunning || pendingFiles.size === 0;
    forgetFiles.disabled = busy || campaignRunning;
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
    } catch (error) {
        if (error.name !== "NotFoundError" && storageRoot) storageStatus.textContent = "No pudimos leer los archivos guardados.";
    } finally {
        updateFileControls(false);
    }
}
void restoreFiles();

saveFiles.addEventListener("click", async () => {
    updateFileControls(true);
    storageStatus.textContent = "Guardando en este dispositivo…";
    try {
        const folder = await storageRoot.getDirectoryHandle(storageFolder, { create: true });
        for (const kind of pendingFiles) {
            const handle = await folder.getFileHandle(assetNames[kind], { create: true });
            await archives[kind].stream().pipeTo(await handle.createWritable());
            storedFiles.add(kind);
            pendingFiles.delete(kind);
        }
        storageStatus.textContent = "Archivos guardados en este navegador.";
    } catch {
        storageStatus.textContent = "No se pudieron guardar todos los archivos. Podés jugar en esta sesión y volver a intentar.";
    } finally {
        updateFileControls(false);
    }
});

forgetFiles.addEventListener("click", async () => {
    updateFileControls(true);
    try {
        await storageRoot.removeEntry(storageFolder, { recursive: true });
        for (const kind of storedFiles) {
            if (!pendingFiles.has(kind)) showFile(kind, null);
        }
        storedFiles.clear();
        storageStatus.textContent = "Copias guardadas eliminadas de este navegador.";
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
});

function draftPrefix(user) {
    return `joey-web:partida-pendiente:${user.uid}:`;
}

function draftKeys(user) {
    const prefix = draftPrefix(user);
    const keys = new Set(drafts.keys());
    try {
        for (let i = 0; i < localStorage.length; i++) keys.add(localStorage.key(i));
    } catch { /* La copia de esta pestaña sigue en memoria. */ }
    return [...keys].filter((key) => key?.startsWith(prefix)).sort();
}

function readDraft(key) {
    if (drafts.has(key)) return drafts.get(key);
    const stored = localStorage.getItem(key);
    if (!stored) return null;
    const draft = JSON.parse(stored);
    profileStamp(draft.profile);
    if (draft.baseProfile !== null) profileStamp(draft.baseProfile);
    if (!Number.isSafeInteger(draft.baseStamp)) throw new Error("No se pudo recuperar la copia pendiente.");
    return draft;
}

function rememberDraft(key, draft) {
    drafts.set(key, draft);
    try {
        if (draft) localStorage.setItem(key, JSON.stringify(draft));
        else localStorage.removeItem(key);
        drafts.delete(key);
        return true;
    } catch {
        return false;
    }
}

function updateAccountControls() {
    googleLogin.hidden = Boolean(player);
    googleLogin.disabled = !cloud || accountBusy;
    googleLogout.hidden = !player;
    googleLogout.disabled = accountBusy;
    accountName.hidden = !player;
    accountName.textContent = player?.email ?? "";
    cloudRetry.disabled = accountBusy;
    keepRemote.disabled = accountBusy;
    updateFileControls();
}

async function loadProfile(owner) {
    for (const key of draftKeys(owner)) {
        const draft = readDraft(key);
        if (!draft) continue;
        const result = await cloud.upload(owner, draft);
        if (result === "conflict") {
            if (owner === player) keepRemote.hidden = false;
            throw new Error("La partida cambió en otro equipo. La copia pendiente quedó en este navegador.");
        }
        rememberDraft(key, null);
    }
    return cloud.read(owner);
}

function showProfile(snapshot) {
    accountReady = true;
    cloudRetry.hidden = true;
    keepRemote.hidden = true;
    if (snapshot.profile === null) {
        cloudStatus.textContent = "Tu cuenta está lista. La campaña empieza desde cero.";
        return;
    }
    const level = /^nivel=(\d+)/m.exec(snapshot.profile)?.[1];
    const wins = /^victorias=(\d+)/m.exec(snapshot.profile)?.[1] ?? "0";
    cloudStatus.textContent = `Partida sincronizada · Nivel ${level} · Victorias ${wins}`;
}

async function syncAccount() {
    if (!player || accountBusy || campaignRunning) return;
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
    accountReady = false;
    accountBusy = false;
    cloudRetry.hidden = true;
    keepRemote.hidden = true;
    if (user && cloud) void syncAccount();
    else cloudStatus.textContent = user ? "Buscando tu partida…" : "Usá la misma cuenta de Google que en las otras versiones.";
    updateAccountControls();
}

async function openCloud() {
    if (connecting) return;
    connecting = true;
    cloudRetry.hidden = true;
    cloudStatus.textContent = "Conectando con Google…";
    try {
        cloud = await connectGoogle(changeAccount);
        updateAccountControls();
        if (player) void syncAccount();
    } catch {
        cloudStatus.textContent = "No se pudo conectar con Google. Revisá tu conexión y volvé a intentar.";
        cloudRetry.hidden = false;
    } finally {
        connecting = false;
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

keepRemote.addEventListener("click", () => {
    if (!player || !window.confirm("¿Descartar las copias pendientes de este navegador y recuperar la partida de la nube?")) return;
    const removed = draftKeys(player).map((key) => rememberDraft(key, null));
    if (removed.every(Boolean)) void syncAccount();
    else cloudStatus.textContent = "No se pudieron quitar todas las copias pendientes. Volvé a intentar.";
});

returnLauncher.addEventListener("click", () => {
    if (campaignSettled) exitRequested = true;
    else {
        leaveCampaign.returnValue = "stay";
        leaveCampaign.showModal();
    }
});
leaveCampaign.addEventListener("close", () => {
    if (leaveCampaign.returnValue === "leave") exitRequested = true;
    if (campaignRunning) document.querySelector("#canvas").focus();
});

startButton.addEventListener("click", async () => {
    if (startButton.disabled || !player) return;
    const owner = player;
    const key = draftPrefix(owner) + Date.now() + ":" + crypto.randomUUID();
    const audio = archives[1] ? openAudio() : null;
    campaignRunning = true;
    updateAccountControls();
    const canvas = document.querySelector("#canvas");
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    launcher.hidden = true;
    board.hidden = false;
    duelStatus.textContent = "";
    loadingMessage.textContent = "Recuperando tu partida…";
    duelLoading.hidden = false;
    returnLauncher.hidden = true;
    exitRequested = false;
    campaignSettled = false;
    canvas.focus();
    if (fullscreen.checked && document.fullscreenEnabled) board.requestFullscreen().catch(() => {});
    let storedLocally = true;
    let failure = "";

    function duelState(state, message) {
        if (state === 2) loadingMessage.textContent = message;
        else if (state === 3) duelLoading.hidden = true;
        else if (state === 1) {
            returnLauncher.hidden = false;
            duelStatus.textContent = "Duelo de campaña en curso";
        } else if (state === 5) {
            campaignSettled = true;
        } else if (state < 0) failure = message;
    }

    try {
        const [snapshot, { default: createDuel }] = await Promise.all([loadProfile(owner), import("./duel.mjs")]);
        if (player !== owner) throw new Error("La cuenta cambió. Volvé a iniciar el duelo.");
        const game = await createDuel({
            archives: archives.map((file) => file && openArchive(file)),
            audio,
            portrait,
            touch,
            canvas,
            duelState,
            initialProfile: snapshot.profile,
            profileSaved: (text) => {
                storedLocally = rememberDraft(key, makeDraft(text, snapshot));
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
        if (snapshot.profile !== null) game.FS.writeFile("/joey-web/perfil.txt", snapshot.profile);
        await game.ccall("joey_web_run", "number", ["number", "number", "number"],
            [Number(fps60.checked), Number(speedy.checked), language.value.charCodeAt(0)], { async: true });
    } catch (error) {
        failure ||= error.message;
    } finally {
        audio?.close();
        if (leaveCampaign.open) leaveCampaign.close("stay");
        if (document.fullscreenElement === board) document.exitFullscreen().catch(() => {});
        canvas.replaceWith(canvas.cloneNode());
        board.hidden = true;
        duelLoading.hidden = true;
        launcher.hidden = false;
        campaignRunning = false;
        fileStatus.textContent = failure;
        updateFileControls();
    }

    if (player === owner) {
        await syncAccount();
        if (!storedLocally && !accountReady) {
            cloudStatus.textContent += " La copia pendiente está solo en esta pestaña hasta que se suba.";
        }
        if (!startButton.disabled) startButton.focus();
    } else if (player) void syncAccount();
});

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
