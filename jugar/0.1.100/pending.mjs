import { profileStamp, validLocal } from "./cloud.mjs";

export const draftPrefix = user => `joey-web:partida-pendiente:${user.uid}:`;

export function pendingProfiles(storage) {
    const memory = new Map();
    function save(key, draft, previousKey) {
        const raw = JSON.stringify(draft);
        try {
            storage().setItem(key, raw);
            memory.delete(key);
            if (previousKey && previousKey !== key) {
                memory.delete(previousKey);
                try { storage().removeItem(previousKey); } catch { /* se unirá también */ }
            }
            return true;
        } catch {
            if (previousKey) memory.delete(previousKey);
            memory.set(key, raw);
            return false;
        }
    }

    function read(key) {
        if (memory.has(key)) return memory.get(key);
        try { return storage().getItem(key); } catch { return null; }
    }

    function complete(key, raw, damaged) {
        if (read(key) !== raw) return; // Hubo otro guardado mientras se subía.
        try {
            if (damaged) {
                const backup = key.replace("partida-pendiente:", "partida-danada:");
                if (storage().getItem(backup) !== null) return;
                storage().setItem(backup, raw);
            }
            if (storage().getItem(key) === raw) storage().removeItem(key);
            memory.delete(key);
        } catch { /* Sin espacio o acceso: conservar el original. */ }
    }

    async function load(owner, cloud, current) {
        const keys = new Set(memory.keys());
        try {
            const db = storage();
            for (let i = 0; i < db.length; i++) keys.add(db.key(i));
        } catch { /* Safari puede bloquear el almacenamiento. */ }
        for (const key of [...keys].sort()) {
            if (!key?.startsWith(draftPrefix(owner))) continue;
            const raw = read(key);
            if (raw == null) continue;
            let draft;
            try {
                draft = JSON.parse(raw);
                profileStamp(draft.profile);
                if (draft.baseProfile !== null) profileStamp(draft.baseProfile);
                if (!Number.isSafeInteger(draft.baseStamp) || draft.baseStamp < 0) throw Error();
            } catch {
                complete(key, raw, true);
                continue;
            }
            // Un fallo al cargar WASM o de red es recuperable, no una copia dañada.
            if (!await validLocal(draft.profile)) {
                complete(key, raw, true);
                continue;
            }
            if (!current()) throw Error("La cuenta cambió. Volvé a iniciar sesión.");
            if (await cloud.upload(owner, draft) !== "saved") throw Error("No pudimos subir la partida. Podés reintentar.");
            complete(key, raw, false);
        }
        if (!current()) throw Error("La cuenta cambió. Volvé a iniciar sesión.");
        return cloud.read(owner);
    }
    return { save, load };
}
