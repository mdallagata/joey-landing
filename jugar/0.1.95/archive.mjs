export async function checkDataHeader(file) {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (header.length !== 12 || new TextDecoder().decode(header.subarray(0, 8)) !== "KCEJYUGI") {
        throw new Error("El archivo elegido no tiene una cabecera data.dat válida.");
    }
    const entries = new DataView(header.buffer).getUint32(8, true);
    if (entries < 1 || entries > 1_000_000 || 12 + entries * 268 > file.size) {
        throw new Error("El índice de data.dat está incompleto o dañado.");
    }
    return entries;
}

export async function checkHdHeader(file) {
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    if (header.length !== 8 || new TextDecoder().decode(header.subarray(0, 4)) !== "JHD1") {
        throw new Error("El archivo elegido no tiene una cabecera hd.dat válida.");
    }
    const entries = new DataView(header.buffer).getUint32(4, true);
    if (entries < 1 || entries > 200_000 || 8 + entries * 11 > file.size) {
        throw new Error("El índice de hd.dat está incompleto o dañado.");
    }
    return entries;
}

const blockSize = 1024 * 1024;


export function openArchive(file, maxBlocks = 8) {
    const pending = new Map();
    const cache = new Map();
    return {
        size: file.size,
        read(offset, length) {
            const end = offset + length;
            if (offset < 0 || length < 0 || end > file.size) return new Uint8Array();
            const start = Math.floor(offset / blockSize) * blockSize;
            const nextBlock = Math.min(start + blockSize, file.size);
            if (end > nextBlock) {
                return file.slice(offset, end).arrayBuffer().then((bytes) => new Uint8Array(bytes));
            }
            const stored = cache.get(start);
            if (stored) {
                cache.delete(start);
                cache.set(start, stored);
                return stored.subarray(offset - start, end - start);
            }
            // Lecturas simultáneas del mismo bloque comparten una sola copia.
            if (!pending.has(start)) {
                const load = file.slice(start, nextBlock).arrayBuffer().then(bytes => {
                    const block = new Uint8Array(bytes);
                    cache.set(start, block);
                    if (cache.size > maxBlocks) cache.delete(cache.keys().next().value);
                    return block;
                }).finally(() => pending.delete(start));
                pending.set(start, load);
            }
            return pending.get(start).then(block => block.subarray(offset - start, end - start));
        },
    };
}
