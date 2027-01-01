/* novedades.txt: bloques «Versión X» separados por una línea vacía, del más nuevo al más viejo. */
const heading = /^Versi[oó]n .+$/gm;      // novedades_en.txt: «Version X»
const numero = title => title.replace(/^Versi[oó]n /, "").trim();

export function newsTitle(text) {
    return text.match(heading)?.[0].trim() ?? "";
}

/* Lo publicado después de la versión `seen`. Sin marca, o si ya no figura, solo la última versión. */
export function newsSince(text, seen) {
    const blocks = [...text.matchAll(heading)];
    if (!blocks.length) return "";
    let end = blocks.findIndex((block) => seen && numero(block[0]) === numero(seen));
    if (end === 0) return "";
    if (end < 0) end = 1;
    return text.slice(blocks[0].index, blocks[end]?.index).trim();
}
