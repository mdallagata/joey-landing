const project = "joey-port";
const database = `projects/${project}/databases/(default)`;
const firestore = `https://firestore.googleapis.com/v1/${database}`;
const profileFields = ["perfil", "t", "mail", "dispositivo"];
const loginPage = "https://mdallagata.github.io/joey-login/";
const sdk = "https://www.gstatic.com/firebasejs/10.12.2/";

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
            signal: AbortSignal.timeout(12000),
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
        const stamp = profileStamp(draft.profile);
        for (let retry = 0; retry < 3; retry++) {
            const current = await read(user);
            if (current.profile === draft.profile && current.stamp === stamp) return "saved";
            if (current.profile !== draft.baseProfile || current.stamp !== draft.baseStamp || stamp <= current.stamp) {
                return "conflict";
            }

            const currentDocument = current.updateTime ? { updateTime: current.updateTime } : { exists: false };
            const response = await request(user, new URL(`${firestore}/documents:commit`), "POST", {
                writes: [{
                    currentDocument,
                    updateMask: { fieldPaths: profileFields },
                    update: {
                        name: `${database}/documents/usuarios/${user.uid}`,
                        fields: {
                            perfil: { stringValue: draft.profile },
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

export async function connectGoogle(onUser) {
    const config = fetch(loginPage, { cache: "no-cache", signal: AbortSignal.timeout(10000) }).then(async (response) => {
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
    firebase.onAuthStateChanged(auth, (user) => onUser(
        user?.providerData.some(({ providerId }) => providerId === "google.com") ? user : null,
    ));
    const tokenFor = async (user) => {
        if (auth.currentUser?.uid !== user.uid) throw new Error("La cuenta cambió. Volvé a iniciar sesión.");
        const token = await user.getIdToken();
        if (auth.currentUser?.uid !== user.uid) throw new Error("La cuenta cambió. Volvé a iniciar sesión.");
        return token;
    };
    return {
        signIn: () => firebase.signInWithPopup(auth, new firebase.GoogleAuthProvider().setCustomParameters({ prompt: "select_account" })),
        signOut: () => firebase.signOut(auth),
        ...createProfileStore(tokenFor),
    };
}
