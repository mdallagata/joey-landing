import { checkDataHeader, checkHdHeader, openArchive } from "./archive.mjs";
import { openAudio } from "./audio.mjs";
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

function updateFileControls(busy = false) {
    fileInput.disabled = busy;
    startButton.disabled = busy || !archives[0];
    saveFiles.disabled = busy || pendingFiles.size === 0;
    forgetFiles.disabled = busy;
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
        updateFileControls();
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
        updateFileControls();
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
        updateFileControls();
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
    updateFileControls();
});

startButton.addEventListener("click", async () => {
    if (!archives[0] || startButton.disabled) return;
    const audio = archives[1] ? openAudio() : null;
    startButton.disabled = true;
    fileInput.disabled = true;
    const canvas = document.querySelector("#canvas");
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    launcher.hidden = true;
    board.hidden = false;
    duelStatus.textContent = "";
    loadingMessage.textContent = "Cargando el juego…";
    duelLoading.hidden = false;
    canvas.focus();
    if (fullscreen.checked && document.fullscreenEnabled) board.requestFullscreen().catch(() => {});

    function duelState(state, message) {
        if (state === 2) {
            loadingMessage.textContent = message;
            return;
        }
        if (state === 3) {
            duelLoading.hidden = true;
            return;
        }
        if (state === 1) {
            duelStatus.textContent = "Duelo de prueba en curso";
            return;
        }
        if (board.hidden) return;
        audio?.close();
        if (document.fullscreenElement === board) document.exitFullscreen().catch(() => {});
        canvas.replaceWith(canvas.cloneNode());
        board.hidden = true;
        duelLoading.hidden = true;
        launcher.hidden = false;
        fileInput.disabled = false;
        startButton.disabled = false;
        fileStatus.textContent = message || "Terminó el duelo de prueba. Podés iniciar otro.";
        startButton.focus();
    }

    try {
        const { default: createDuel } = await import("./duel.mjs");
        const game = await createDuel({
            archives: archives.map((file) => file && openArchive(file)),
            audio,
            portrait,
            touch,
            canvas,
            duelState,
            noInitialRun: true,
            onAbort: () => duelState(-1, "El navegador interrumpió el duelo. Volvé a intentar."),
        });
        await game.ccall("joey_web_run", "number", ["number", "number", "number"],
            [Number(fps60.checked), Number(speedy.checked), language.value.charCodeAt(0)], { async: true });
    } catch (error) {
        duelState(-1, error.message);
    }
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
