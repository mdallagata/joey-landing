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
let currentCommit;
let hasUpdate = false;

document.querySelector("#fullscreen-option").hidden = !document.fullscreenEnabled;

fileInput.addEventListener("change", async () => {
    const files = Array.from(fileInput.files);
    if (!files.length) return;
    fileInput.value = "";
    fileInput.disabled = true;
    startButton.disabled = true;
    fileStatus.textContent = "Comprobando archivos…";
    const messages = [];
    for (const file of files) {
        const kind = assetNames.indexOf(file.name.toLowerCase());
        if (kind < 0) {
            messages.push(`No se reconoce ${file.name}.`);
            continue;
        }
        try {
            if (file.size > 0xffffffff) throw new Error("El archivo supera el tamaño admitido.");
            await (kind === 2 ? checkHdHeader(file) : checkDataHeader(file));
            archives[kind] = file;
            assetStatuses[kind].textContent = "Encontrado";
            assetStatuses[kind].setAttribute("data-ready", "");
        } catch (error) {
            if (!archives[kind]) assetStatuses[kind].textContent = "Archivo inválido";
            messages.push(`${file.name} · ${error.message}`);
        }
    }
    fileStatus.textContent = messages.join(" ");
    fileInput.disabled = false;
    startButton.disabled = !archives[0];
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
    const response = await fetch("./build.json", { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudo leer la versión web.");
    return response.json();
}

versionButton.addEventListener("click", async () => {
    if (hasUpdate) {
        location.reload();
        return;
    }
    versionButton.disabled = true;
    engineStatus.textContent = "Buscando actualización…";
    try {
        const latest = await readVersion();
        hasUpdate = latest.webCommit !== currentCommit;
        engineStatus.textContent = hasUpdate ? "Hay una versión web nueva. Al recargar, volvé a elegir los archivos." : "Estás al día.";
        if (hasUpdate) versionButton.textContent = "Actualizar página";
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
    versionLabel.textContent = `Web · ${currentCommit.slice(0, 8)}`;
    engineStatus.textContent = "Estás al día.";
    versionButton.disabled = false;
} catch (error) {
    engineStatus.textContent = error.message;
}
