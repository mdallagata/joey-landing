const onlineFile = /^(?:volumen\.txt|condiciones\.txt|interfaz\.txt|partida[1-6]\.txt|torneo\.txt|torneo_curso\.txt|[0-9a-f]{8}\.ultimo|repeticion\.txt|perfil\.txt\.(?:online|elo|salas|viva|[0-9a-f]{8}\.(?:chat-leidos|duelos|cierres|[0-9a-f]{8}\.[01]\.acciones)))$/;
const maxSize = 262144;
const directory = "/joey-web/";

// El juego conserva hasta 60 copias inmutables. El índice cambia al agregar
// o borrar. Una sola escritura evita índices sin partida si se agota la cuota.
function replayNames(index) {
    const names = new Set();
    for (const line of index.split("\n")) {
        if (!line) continue;
        const id = /^([1-9]\d{0,18}) /.exec(line)?.[1];
        if (!id || names.size >= 60) throw new Error("Índice de repeticiones inválido");
        names.add("rep_" + id + ".txt");
    }
    return names;
}

function replayGallery(fs, key) {
    const path = directory + "repeticiones.txt";
    let raw = localStorage.getItem(key);
    let previous = null;
    if (raw !== null) {
        const {index, games} = JSON.parse(raw);
        const names = replayNames(index);
        for (const name of names) {
            if (typeof games[name] !== "string" || games[name].length >= maxSize)
                throw new Error("Repetición incompleta");
        }
        for (const name of names) fs.writeFile(directory + name, games[name]);
        fs.writeFile(path, index);
        previous = index;
    }
    return () => {
        const index = fs.readFile(path, {encoding:"utf8"});
        if (index === previous) return true;
        const games = {};
        for (const name of replayNames(index)) {
            const text = fs.readFile(directory + name, {encoding:"utf8"});
            if (!text?.startsWith("JOEYREP 1") || text.length >= maxSize) return false;
            games[name] = text;
        }
        const next = JSON.stringify({index, games});
        const stored = localStorage.getItem(key);
        if (stored !== raw && stored !== next) return false;
        localStorage.setItem(key, next);
        raw = next;
        previous = index;
        return true;
    };
}

export function onlineFiles(fs, uid) {
    const key = "joey-web:online:" + uid;
    const prefix = key + ":";
    const saved = new Map();
    let usable = true;
    try {
        // Las instalaciones anteriores guardaban todos los archivos en una sola entrada.
        for (const [name, text] of Object.entries(JSON.parse(localStorage.getItem(key) ?? "{}"))) {
            if (onlineFile.test(name) && typeof text === "string" && text.length < maxSize) saved.set(name, text);
        }
        for (let i = 0; i < localStorage.length; i++) {
            const item = localStorage.key(i);
            if (!item?.startsWith(prefix)) continue;
            const name = item.slice(prefix.length);
            if (!onlineFile.test(name)) continue;
            const text = JSON.parse(localStorage.getItem(item));
            if (text === null) saved.delete(name);
            else if (typeof text === "string" && text.length < maxSize) saved.set(name, text);
        }
    } catch { usable = false; }
    for (const [name, text] of saved) fs.writeFile(directory + name, text);

    let gallery;
    try { gallery = replayGallery(fs, prefix + "galeria"); }
    catch { /* Un índice dañado no bloquea los otros guardados. */ }
    return () => {
        if (!usable) return false;
        let complete = true;
        const names = fs.readdir(directory);
        const current = new Set(names.filter(name => onlineFile.test(name)));
        for (const name of new Set([...saved.keys(), ...current])) {
            const path = directory + name;
            try {
                if (current.has(name) && fs.stat(path).size >= maxSize) { complete = false; continue; }
                const text = current.has(name) ? fs.readFile(path, { encoding: "utf8" }) : null;
                const before = saved.get(name) ?? null;
                if (text === before) continue;
                const stored = localStorage.getItem(prefix + name);
                const other = stored === null ? before : JSON.parse(stored);
                if (other !== before && other !== text) { complete = false; continue; }
                // null evita resucitar un archivo borrado de la copia del formato anterior.
                localStorage.setItem(prefix + name, JSON.stringify(text));
                if (text === null) saved.delete(name);
                else saved.set(name, text);
            } catch { complete = false; }
        }
        try {
            if (!gallery || (names.includes("repeticiones.txt") && !gallery())) complete = false;
        } catch { complete = false; }
        return complete;
    };
}

export async function withOnlineSession(uid, play) {
    const locks = globalThis.navigator?.locks;
    if (!locks) { await play(); return true; }
    return locks.request("joey-web:game:" + uid, { ifAvailable: true }, async lock => {
        if (!lock) return false;
        await play();
        return true;
    });
}
