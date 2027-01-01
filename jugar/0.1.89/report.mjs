// Solo etiquetas del programa. Nunca copiar el evento, texto del DOM, excepciones o rutas.
const actions = new Map([
    ["game-data", "Elegir archivos"], ["forget-files", "Quitar archivos del juego"],
    ["google-login", "Iniciar sesión"], ["cloud-retry", "Reintentar sincronización"],
    ["start-duel", "Abrir juego"], ["return-launcher", "Volver al inicio"],
    ["check-version", "Buscar actualización"], ["install", "Instalar"],
    ["failed", "Fallo del juego"], ["load", "Cargar inicio"],
]);
export function recentActions() {
    const recent = [];
    return {
        add(key) {
            if (key === "google-logout") recent.length = 0;
            if (!actions.has(key)) return;
            if (recent.length === 12) recent.shift();
            recent.push(actions.get(key));
        },
        link(version, mobile) {
            const details = new URLSearchParams({
                categoria: "Interfaz", sistema: mobile ? "Web táctil" : "Web de escritorio",
                version: /^\d+\.\d+\.\d+$/.test(version) ? version : "Desarrollo",
                modo: "Inicio web", jugadas: recent.join("\n"),
            });
            return "https://mdallagata.github.io/joey-landing/reportar.html#" + details;
        }
    };
}
