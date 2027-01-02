/* Los botones del launcher suenan y vibran como los del menú del juego (pedido del usuario, 1/1/2027). El sonido es el decide.wav del Voice.dat elegido;
   sin ese archivo solo vibra, igual que el menú. */
const entrySize = 268;

/** Lee el índice de Voice.dat: nombres (con los nibbles al revés), posición y tamaños. */
export async function voiceIndex(file) {
    const header = new DataView(await file.slice(0, 12).arrayBuffer());
    if (header.byteLength < 12 || new TextDecoder().decode(new Uint8Array(header.buffer, 0, 8)) !== "KCEJYUGI") return [];
    const count = header.getUint32(8, true);
    if (count > 20_000) return [];
    const bytes = new Uint8Array(await file.slice(12, 12 + count * entrySize).arrayBuffer()), view = new DataView(bytes.buffer), entries = [];
    for (let at = 0; at + entrySize <= bytes.length; at += entrySize) {
        let name = "";
        for (let i = 0; i < 256; i++) {
            const code = ((bytes[at + i] << 4) | (bytes[at + i] >> 4)) & 255;
            if (!code) break;
            name += String.fromCharCode(code);
        }
        entries.push({ name: name.toLowerCase(), offset: view.getUint32(at + 256, true), size: view.getUint32(at + 260, true), stored: view.getUint32(at + 264, true) });
    }
    return entries;
}
/** Idiomas de voz que trae el archivo, con la letra que usa el juego en voces_idioma.txt. */
export function voiceLanguages(entries) {
    return [["e", "english"], ["s", "spanish"], ["g", "german"], ["f", "french"], ["i", "italian"], ["j", "japanese"]]
        .filter(([, folder]) => entries.some(({ name }) => name.startsWith("joey\\" + folder + "\\internal\\joey_"))).map(([letter]) => letter);
}
export async function clickSound(file, entries) {
    const entry = entries.find(({ name, size, stored }) => name.endsWith("\\internal\\decide.wav") && size === stored && size < 2_000_000);
    return entry ? file.slice(entry.offset, entry.offset + entry.size).arrayBuffer() : null;
}

export function launcherClicks(root, { volume }) {
    let context, wav = null, sound = null;
    const press = async () => {
        try { navigator.vibrate?.(15); } catch { /* El navegador no vibra. */ }
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!wav || !Audio) return;
        try {
            context ??= new Audio();
            if (context.state !== "running") await context.resume();
            sound ??= await context.decodeAudioData(wav.slice(0));
            const source = context.createBufferSource(), gain = context.createGain();
            source.buffer = sound; gain.gain.value = volume();
            source.connect(gain).connect(context.destination); source.start();
        } catch { /* Sin audio el launcher sigue igual. */ }
    };
    root.addEventListener("click", event => { if (event.target.closest?.("button:not(:disabled), label.picker")) void press(); }, true);
    root.addEventListener("change", event => { if (event.target.matches?.("select, input[type=checkbox]")) void press(); }, true);
    return { use(bytes) { wav = bytes; sound = null; } };
}
