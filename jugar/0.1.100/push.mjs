/* Avisos con el juego cerrado. El navegador se anota en FCM y su token va al mismo /registrar que usa Android.
   La configuración es pública y sale de notifications.json en joey-releases: {"url", "emisor", "web": {"app", "clave", "vapid"}}.
   Sin "web" no se ofrece nada. El service worker (sw.js) muestra los avisos solo a la cuenta anotada acá. */
const configUrl = "https://raw.githubusercontent.com/mdallagata/joey-releases/main/notifications.json";
const sdk = "https://www.gstatic.com/firebasejs/10.12.2/";
const accountCache = "joey-push-v1";
const accountKey = new URL("../.joey-push/cuenta", import.meta.url).href;
const gameRoot = new URL("../", import.meta.url).href;

export function pushSupported() {
    return window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window
        && "Notification" in window && "caches" in window;
}

export async function pushConfig(fetcher = fetch) {
    const response = await fetcher(configUrl, { cache: "no-cache", signal: AbortSignal.timeout?.(10000) });
    if (!response.ok) return null;
    const { url, emisor, web } = await response.json();
    // La configuración descargada no puede cambiar el destino del token de sesión.
    return url === "https://joey-avisos.mauriciodallagata.workers.dev" && emisor && web?.app && web?.clave && web?.vapid
        ? { url, emisor, app: web.app, clave: web.clave, vapid: web.vapid } : null;
}

async function fcmToken({ app, clave, vapid, emisor }, serviceWorkerRegistration) {
    const [{ initializeApp, getApps }, { getMessaging, getToken }] = await Promise.all([
        import(sdk + "firebase-app.js"), import(sdk + "firebase-messaging.js"),
    ]);
    const push = getApps().find(({ name }) => name === "avisos")
        ?? initializeApp({ apiKey: clave, projectId: "joey-port", appId: app, messagingSenderId: emisor }, "avisos");
    return getToken(getMessaging(push), { vapidKey: vapid, serviceWorkerRegistration });
}

export async function pushAccount() {
    try { return await (await (await caches.open(accountCache)).match(accountKey))?.text() ?? ""; } catch { return ""; }
}

/* Primero se olvida la cuenta: desde ahí sw.js no muestra nada. Después se anula la suscripción de cada versión
   y FCM informa el token como vencido, así el servidor lo borra. */
export async function disablePush() {
    await (await caches.open(accountCache)).delete(accountKey);
    for (const registration of await navigator.serviceWorker.getRegistrations()) {
        if (!registration.scope.startsWith(gameRoot)) continue;
        await (await registration.pushManager.getSubscription())?.unsubscribe();
    }
}

/* El permiso se pide antes, dentro del toque del jugador. isCurrent evita anotar una cuenta que ya salió. */
export async function enablePush({ config, uid, idToken, isCurrent, token = fcmToken, fetcher = fetch }) {
    const registration = await navigator.serviceWorker.ready;
    const device = await token(config, registration);
    const authorization = "Bearer " + await idToken();
    if (!isCurrent()) return false;
    const response = await fetcher(config.url + "/registrar", {
        method: "POST", headers: { Authorization: authorization, "Content-Type": "application/json" },
        body: JSON.stringify({ token: device, web: true }), signal: AbortSignal.timeout?.(15000),
    });
    if (!response.ok) throw new Error("El servidor de avisos contestó " + response.status);
    if (!isCurrent()) return false;
    await (await caches.open(accountCache)).put(accountKey, new Response(uid));
    return true;
}
