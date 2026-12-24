const onlineFile = /^(?:volumen\.txt|partida[1-6]\.txt|torneo\.txt|repeticion\.txt|perfil\.txt\.(?:online|elo|salas|[0-9a-f]{8}\.(?:chat-leidos|duelos|cierres|[0-9a-f]{8}\.[01]\.acciones)))$/;
const maxSize = 262144;
const directory = "/joey-web/";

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

    return () => {
        if (!usable) return false;
        let complete = true;
        const current = new Set(fs.readdir(directory).filter(name => onlineFile.test(name)));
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
