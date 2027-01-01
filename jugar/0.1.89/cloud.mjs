const project = "joey-port";
const database = `projects/${project}/databases/(default)`;
const firestore = `https://firestore.googleapis.com/v1/${database}`;
const rtdb = "https://joey-port-default-rtdb.firebaseio.com/";
const publicLimit = 65536;
const profileFields = ["perfil", "t", "mail", "dispositivo"];
const loginPage = "https://mdallagata.github.io/joey-login/";
const sdk = "https://www.gstatic.com/firebasejs/10.12.2/";

function timeoutSignal(ms) {
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") return AbortSignal.timeout(ms);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
}

export function profileStamp(profile) {
    if (typeof profile !== "string" || profile.length > 100_000 || profile.includes("\0") ||
        !/^formato=1\r?$/m.test(profile) || !/^nivel=[1-7]\r?$/m.test(profile)) {
        throw new Error("La partida guardada tiene un formato inválido.");
    }
    const matches = [...profile.matchAll(/^actualizado=(\d+)\r?$/gm)];
    const stamp = Number(matches[0]?.[1] ?? 0);
    if (matches.length > 1 || !Number.isSafeInteger(stamp) || stamp < 0) {
        throw new Error("La partida guardada tiene una fecha inválida.");
    }
    return stamp;
}

function decodeProfile({ fields, updateTime }) {
    if (typeof updateTime !== "string" || !updateTime) throw new Error("No se pudo identificar la partida de la nube.");
    if (!fields?.perfil) return { profile: null, stamp: 0, updateTime };
    const profile = fields.perfil.stringValue;
    const profileTime = profileStamp(profile);
    const remoteTime = fields.t?.integerValue;
    const stamp = fields.t === undefined ? profileTime : Number(remoteTime);
    if (fields.t !== undefined && (!/^\d+$/.test(remoteTime ?? "") || !Number.isSafeInteger(stamp))) {
        throw new Error("La partida de la nube tiene una fecha inválida.");
    }
    return { profile, stamp, updateTime };
}

// Usar el lector, la unión y el escritor del port, sin cargar SDL ni el duelo.
let engine;
async function profiles() {
    if (!engine) engine = import("./profile-merge.mjs").then(m => m.default()).catch(error => {
        engine = null;
        throw error;
    });
    return engine;
}

export async function validLocal(text) {
    const m = await profiles();
    m.FS.writeFile("/local", text);
    return Boolean(m._check_local());
}

async function combine(draft, remote) {
    const m = await profiles();
    m.FS.writeFile("/local", draft.profile);
    m.FS.writeFile("/remote", remote.profile);
    if (!m._combine(profileStamp(draft.profile), remote.stamp, Number(draft.baseStamp > 0))) {
        throw Error("No se pudo juntar la partida. Podés reintentar.");
    }
    return m.FS.readFile("/merged", { encoding: "utf8" });
}

export function createProfileStore(tokenFor, fetcher = fetch) {
    async function request(user, url, method = "GET", body) {
        const token = await tokenFor(user);
        const headers = { Authorization: `Bearer ${token}` };
        if (body) headers["Content-Type"] = "application/json";
        return fetcher(url, {
            method,
            headers,
            body: body && JSON.stringify(body),
            cache: "no-store",
            signal: timeoutSignal(12000),
        });
    }

    async function read(user) {
        const url = new URL(`${firestore}/documents/usuarios/${encodeURIComponent(user.uid)}`);
        url.searchParams.append("mask.fieldPaths", "perfil");
        url.searchParams.append("mask.fieldPaths", "t");
        const response = await request(user, url);
        if (response.status === 404) return { profile: null, stamp: 0, updateTime: null };
        if (!response.ok) throw new Error("No pudimos consultar tu partida en la nube.");
        return decodeProfile(await response.json());
    }

    async function upload(user, draft) {
        const localStamp = profileStamp(draft.profile);
        for (let retry = 0; retry < 3; retry++) {
            const current = await read(user);
            if (current.profile === draft.profile && current.stamp === localStamp) return "saved";
            // Cada intento parte del borrador original. Nunca reutilizar una unión
            // calculada contra una versión que perdió la carrera.
            const changed = current.profile !== draft.baseProfile || current.stamp !== draft.baseStamp;
            let profile = draft.profile;
            if (changed && current.profile !== null && current.profile !== draft.profile) {
                profile = await combine(draft, current);
            } else if (localStamp <= current.stamp) {
                profile = makeDraft(profile, current).profile;
            }
            const stamp = profileStamp(profile);

            const currentDocument = current.updateTime ? { updateTime: current.updateTime } : { exists: false };
            const response = await request(user, new URL(`${firestore}/documents:commit`), "POST", {
                writes: [{
                    currentDocument,
                    updateMask: { fieldPaths: profileFields },
                    update: {
                        name: `${database}/documents/usuarios/${user.uid}`,
                        fields: {
                            perfil: { stringValue: profile },
                            t: { integerValue: String(stamp) },
                            mail: { stringValue: user.email ?? "" },
                            dispositivo: { stringValue: "web" },
                        },
                    },
                }],
            });
            if (response.ok) return "saved";
            if ([404, 409, 412].includes(response.status)) continue;
            const issue = await response.json().catch(() => ({}));
            if (issue.error?.status !== "FAILED_PRECONDITION") throw new Error("No pudimos subir la partida. Podés reintentar.");
        }
        throw new Error("La partida se está actualizando en otro dispositivo. Volvé a intentar.");
    }

    return { read, upload };
}

export function makeDraft(profile, base) {
    const stamp = Math.max(profileStamp(profile), base.stamp + 1, Math.floor(Date.now() / 1000));
    let updated = profile.replace(/^actualizado=\d+(?=\r?$)/m, `actualizado=${stamp}`);
    if (updated === profile && !/^actualizado=\d+\r?$/m.test(profile)) {
        updated = `${profile.trimEnd()}\nactualizado=${stamp}\n`;
    }
    return { profile: updated, baseProfile: base.profile, baseStamp: base.stamp };
}

/* Puente entre el motor web (cloud.c / online_ui.inc) y la sesión de Google del launcher.
   Firestore y Realtime Database se consultan directo con el ID token del SDK:
   - las llamadas del stack principal usan promesas con Asyncify (requestMain),
   - el hilo cooperativo del online inicia trabajos (start) y los sondea sin bloquear,
   - el timbre es un EventSource de RTDB mantenido entre cuadros. */
export function createNubeBridge({ getUser, tokenFor, signIn, signOut, isLoginPending, fetcher = fetch } = {}) {
    const jobs = new Map();
    let nextJob = 0;
    let lastMain = { code: 0, bytes: null };

    const connected = () => Boolean(getUser?.());
    const uid = () => getUser?.()?.uid ?? "";
    const mail = () => getUser?.()?.email ?? "";
    const loginPending = () => Boolean(isLoginPending?.());

    async function perform(kind, method, path, body, token) {
        let url = path;
        const headers = {};
        if (kind !== "public") {
            if (!token) return { code: 0, bytes: null };
            if (kind === "rest" && method === "DATOS") {
                const part = token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");   /* nombre de la cuenta: online_nombre, en online.c */
                return { code: 200, bytes: Uint8Array.from(atob(part), (c) => c.charCodeAt(0)) };
            }
            if (kind === "rest") {
                if (method === "BORRAR") {                              /* borrar la cuenta: servidor de avisos (online_borrar_cuenta) */
                    url = "https://joey-avisos.mauriciodallagata.workers.dev/borrar"; method = "POST";
                } else url = `${firestore}/documents${path === ":commit" ? "" : "/"}${path}`;
            } else if (kind === "rtdb") {
                const [node, filters] = path.split("?");                 /* "ruta?orderBy=...": lo que sigue al ? son filtros */
                url = `${rtdb}${node}.json?${filters ? `${filters}&` : ""}auth=${encodeURIComponent(token)}`;
            } else {
                return { code: 0, bytes: null };
            }
            headers.Authorization = `Bearer ${token}`;
            if (body) headers["Content-Type"] = "application/json";
        }
        const init = {
            method: (method || "GET").toUpperCase(),
            headers,
            cache: "no-store",
            signal: timeoutSignal(kind === "public" ? 8000 : 20000),
        };
        if (kind !== "public" && body) init.body = body;
        const response = await fetcher(url, init);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (kind === "public") {
            if (!response.ok || bytes.byteLength === 0 || bytes.byteLength > publicLimit) {
                return { code: response.status, bytes: null };
            }
        }
        return { code: response.status, bytes };
    }

    async function authenticated(kind, method, path, body) {
        let previous = null;
        for (let attempt = 0; attempt < 2; attempt++) {
            let token;
            try {
                token = await tokenFor?.(attempt > 0);
            } catch {
                return { code: previous ? 401 : 0, bytes: null };
            }
            if (!token) return { code: previous ? 401 : 0, bytes: null };
            let result;
            try {
                result = await perform(kind, method, path, body, token);
            } catch {
                return { code: 0, bytes: null };
            }
            if (result.code !== 401) return result;
            previous = result;
        }
        return { code: 401, bytes: null };
    }

    function limited(promise, ms) {
        return new Promise((resolve) => {
            let done = false;
            const timer = setTimeout(() => {
                if (done) return;
                done = true;
                resolve({ code: 0, bytes: null });
            }, ms);
            const finish = (value) => {
                if (done) return;
                done = true;
                clearTimeout(timer);
                resolve(value);
            };
            promise.then(finish, () => finish({ code: 0, bytes: null }));
        });
    }

    function request(kind, method, path, body) {
        body = body || null;
        if (kind === "public") return limited(perform("public", "GET", path, null, null), 10000);
        if (!connected()) return Promise.resolve({ code: 0, bytes: null });
        return limited(authenticated(kind, method, path, body), 26000);
    }

    /* ---- timbre (SSE de Realtime Database) */
    const timbre = {
        path: "", ok: false, count: 0, failures: 0, epoch: 0,
        stream: null, retryTimer: null, starting: false, forceNext: false, seenPath: "", seenData: undefined,
    };

    function closeStream() {
        timbre.ok = false;
        const stream = timbre.stream;
        timbre.stream = null;
        if (!stream) return;
        if (stream.silence) clearInterval(stream.silence);
        stream.es.onopen = null;
        stream.es.onerror = null;
        stream.es.close();
    }

    function clearRetry() {
        if (timbre.retryTimer) {
            clearTimeout(timbre.retryTimer);
            timbre.retryTimer = null;
        }
    }

    function closeTimbre() {
        timbre.epoch++;
        clearRetry();
        closeStream();
        timbre.starting = false;
    }

    function retryTimbre(epoch, force, countFailure) {
        if (epoch !== timbre.epoch || !timbre.path || !connected()) return;
        closeStream();
        timbre.starting = false;
        if (countFailure) timbre.failures += 1;
        timbre.forceNext = force;
        if (timbre.retryTimer) return;
        const delay = countFailure ? Math.min(Math.max(1, timbre.failures) * 3000, 60000) : 0;
        timbre.retryTimer = setTimeout(() => {
            timbre.retryTimer = null;
            openTimbre(timbre.forceNext);
        }, delay);
    }

    function openTimbre(force) {
        const path = timbre.path;
        if (!path || timbre.stream || timbre.starting || !connected()) return;
        const epoch = timbre.epoch;
        timbre.starting = true;
        let tokenPromise;
        try {
            tokenPromise = Promise.resolve(tokenFor?.(force));
        } catch {
            tokenPromise = Promise.reject(new Error("token"));
        }
        limited(tokenPromise.then((token) => ({ token })), 10000).then(({ token }) => {
            if (epoch !== timbre.epoch) return;
            timbre.starting = false;
            if (!token || typeof EventSource === "undefined") {
                retryTimbre(epoch, true, true);
                return;
            }
            if (timbre.stream || !timbre.path || !connected()) return;
            let es;
            try {
                es = new EventSource(`${rtdb}${path}.json?auth=${encodeURIComponent(token)}`);
            } catch {
                retryTimbre(epoch, true, true);
                return;
            }
            const stream = { es, silence: null, lastData: Date.now(), start: Date.now(), gotData: false };
            timbre.stream = stream;
            const alive = () => epoch === timbre.epoch && timbre.stream === stream && timbre.path === path;
            es.onopen = () => {
                if (!alive()) return;
                stream.lastData = Date.now();
                stream.silence = setInterval(() => {
                    if (!alive()) return;
                    if (Date.now() - stream.lastData > 90000) retryTimbre(epoch, false, false);
                }, 15000);
            };
            const onData = (event) => {
                if (!alive()) return;
                stream.gotData = true;
                stream.lastData = Date.now();
                timbre.ok = true;
                timbre.failures = 0;
                /* al reconectar llega el mismo valor de antes: no es un aviso nuevo y no se relee nada (29/12/2026) */
                const data = event?.data;
                const repeated = path.startsWith("timbre/") && data !== undefined && timbre.seenPath === path && timbre.seenData === data;
                timbre.seenPath = path;
                timbre.seenData = data;
                if (!repeated) timbre.count++;
            };
            const onKeepAlive = () => {
                if (alive()) stream.lastData = Date.now();
            };
            es.addEventListener("put", onData);
            es.addEventListener("patch", onData);
            es.addEventListener("keep-alive", onKeepAlive);
            es.addEventListener("cancel", () => {
                if (alive()) retryTimbre(epoch, false, true);
            });
            es.addEventListener("auth_revoked", () => {
                if (alive()) retryTimbre(epoch, true, false);
            });
            es.onerror = () => {
                const early = path.startsWith("timbre/") && Date.now() - stream.start < 20000;   /* se corta enseguida: esperar antes de volver */
                if (alive()) retryTimbre(epoch, !stream.gotData, !stream.gotData || early);
            };
        }, () => retryTimbre(epoch, true, true));
    }

    function updateTimbre(path) {
        path = String(path ?? "");
        if (path !== timbre.path) {
            closeTimbre();
            timbre.path = path;
            timbre.ok = false;
            timbre.failures = 0;
            timbre.forceNext = false;
            if (path && connected()) openTimbre(false);
        } else if (!path) {
            if (timbre.stream || timbre.retryTimer || timbre.starting) closeTimbre();
        } else if (!connected()) {
            if (timbre.stream || timbre.retryTimer || timbre.starting) closeTimbre();
        } else if (!timbre.stream && !timbre.retryTimer && !timbre.starting) {
            openTimbre(timbre.forceNext);
        }
        return { n: timbre.count, ok: timbre.ok && Boolean(timbre.stream) && connected() };
    }

    return {
        connected, uid, mail, loginPending,
        login() {
            if (connected()) return;
            try { void Promise.resolve(signIn?.()).catch(() => {}); } catch { /* sin gesto o bloqueado */ }
        },
        logout() {
            try { void Promise.resolve(signOut?.()).catch(() => {}); } catch { /* sin sesión */ }
        },
        requestMain(kind, method, path, body) {
            return request(kind, method, path, body).then((result) => {
                lastMain = result;
                return result;
            });
        },
        lastCode() { return lastMain.code; },
        lastIsNull() { return lastMain.bytes === null; },
        lastLength() { return lastMain.bytes ? lastMain.bytes.byteLength : 0; },
        lastBytes() { return lastMain.bytes; },
        lastRelease() { lastMain = { code: 0, bytes: null }; },
        start(kind, method, path, body) {
            if (kind !== "public" && !connected()) return 0;
            if (jobs.size >= 16) return 0;
            const id = ++nextJob;
            const job = { done: false, code: 0, bytes: null };
            jobs.set(id, job);
            request(kind, method, path, body).then((result) => {
                job.code = result.code;
                job.bytes = result.bytes;
                job.done = true;
            });
            return id;
        },
        jobReady(id) { return jobs.get(id)?.done ? 1 : 0; },
        jobCode(id) { return jobs.get(id)?.code ?? 0; },
        jobIsNull(id) { return jobs.get(id)?.bytes === null || !jobs.has(id) ? 1 : 0; },
        jobLength(id) { return jobs.get(id)?.bytes?.byteLength ?? 0; },
        jobBytes(id) { return jobs.get(id)?.bytes ?? null; },
        jobRelease(id) { jobs.delete(id); },
        timbre(path) { return updateTimbre(path); },
        reset() {
            closeTimbre();
            timbre.path = "";
            timbre.ok = false;
            timbre.count = 0;
            timbre.failures = 0;
            timbre.forceNext = false;
            jobs.clear();
            lastMain = { code: 0, bytes: null };
        },
    };
}

export async function connectGoogle(onUser) {
    const config = fetch(loginPage, { cache: "no-cache", signal: timeoutSignal(10000) }).then(async (response) => {
        if (!response.ok) throw new Error("No pudimos cargar el acceso de Google.");
        const apiKey = /\bapiKey:\s*["']([A-Za-z0-9_-]+)["']/.exec(await response.text())?.[1];
        if (!apiKey) throw new Error("No pudimos cargar el acceso de Google.");
        return { apiKey, projectId: project, authDomain: `${project}.firebaseapp.com` };
    });
    const [options, { initializeApp }, firebase] = await Promise.all([
        config, import(sdk + "firebase-app.js"), import(sdk + "firebase-auth.js"),
    ]);
    const auth = firebase.getAuth(initializeApp(options));
    auth.languageCode = "es";
    let currentUser = null;
    let loginPending = false;
    firebase.onAuthStateChanged(auth, (user) => {
        currentUser = user?.providerData.some(({ providerId }) => providerId === "google.com") ? user : null;
        onUser(currentUser);
    });
    const tokenFor = async (user, force = false) => {
        if (!user) throw new Error("Sin sesión.");
        if (auth.currentUser?.uid !== user.uid) throw new Error("La cuenta cambió. Volvé a iniciar sesión.");
        const token = await user.getIdToken(force);
        if (auth.currentUser?.uid !== user.uid) throw new Error("La cuenta cambió. Volvé a iniciar sesión.");
        return token;
    };
    const signIn = async () => {
        if (loginPending) return;
        loginPending = true;
        try {
            return await firebase.signInWithPopup(auth, new firebase.GoogleAuthProvider().setCustomParameters({ prompt: "select_account" }));
        } finally {
            loginPending = false;
        }
    };
    const signOut = () => firebase.signOut(auth);
    const bridge = createNubeBridge({
        getUser: () => currentUser,
        tokenFor: (force) => currentUser ? tokenFor(currentUser, force) : Promise.reject(new Error("Sin sesión.")),
        signIn,
        signOut,
        isLoginPending: () => loginPending,
    });
    return {
        signIn,
        signOut,
        ...createProfileStore((user) => tokenFor(user)),
        tokenFor,
        nube: bridge,
    };
}
