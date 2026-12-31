const assets={"archive.mjs":"77cbd0782ae476a41fb573c57469c6e6e82bed616989b572cb52a384d0960e75","audio.mjs":"ba048da483d6268bcadfd47ea50b504b8e5db11122ebd41b0b75c629a7769743","cloud.mjs":"0c027329377c6cb9e48870bf4f47de865d238b768e33883b72d24f4eaa746cab","duel.mjs":"503f5aadb3ed415ef2eb29fa933340caac07aa940c703449d5255aecedbc5734","duel.wasm":"3b1c4b9cf2deaafa182dec8fad1bdd94e49abca96d7adc50f17d998e56ffa7b1","estilo.css":"493aa1be46765d39af820df6b47a0ca89aac724d60c88783199f16b4182fe151","idioma.mjs":"438f97e3d02f05a9a5f92dcedab2fb8ea4b8a54986899c7fdc987fa65d33bae9","joey-192.png":"5e63f534d3946c1712e78676a3db7286d2e0fc0e7669929255edae282281d60a","joey-512.png":"ae5a86e74d34792b69544260eaf90b53e30b78f64527cc5fb10c81f75d7e39d1","joey.mjs":"b09980e672eee58421a161b94339e4fd6e3c4e781bed185590726fda5e6eb819","joey.wasm":"4b25350b74ba0408cd0a2990c3ac7f296d43c8d886801ab8bbd39590155fb23e","main.mjs":"12b215641eb9f878df59514035f5f3a30d784e67deeda95e0f828f88432171ef","news.mjs":"5efe8aa7066bcd80df5ed193e1914d3f5e7d79aa100de694bbff5c8fd131843b","online-files.mjs":"da7168b580c969e75fc379a2e937e2ee3ed55f14e15fb324a64d52eaafc71802","push.mjs":"75aa4aff32931a155bc0638e866963d1714e55779f8b5ef276f7dfccbfbdf302","report.mjs":"67782f0e9e09c171a0840c3ada1bf49d8d23ab6be4df2f921aacb4a660143ca0"};
// Compartir solo recursos estáticos por hash. El alcance de cada worker
// sigue limitado a su versión. No interceptar navegación, cuentas ni archivos.
const scopeURL=new URL("./",self.location.href);
const cacheName="joey-static-v1";
const allowed=new Map(Object.entries(assets).map(([name,hash])=>[
    new URL(name,scopeURL).href,
    {key:new URL("../.joey-content/"+hash+"."+name.split(".").pop(),scopeURL).href,hash}
]));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));

async function verified(response,hash) {
    if (!response || response.status!==200 || response.redirected) return false;
    const digest=await crypto.subtle.digest("SHA-256",await response.clone().arrayBuffer());
    return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("")===hash;
}

async function shared(request,{key,hash}) {
    let cache;
    try {
        cache=await caches.open(cacheName);
        const hit=await cache.match(key);
        // Limpiar la URL original para que los imports relativos usen la carpeta actual.
        if(await verified(hit,hash)) return new Response(hit.body,{headers:hit.headers});
        if(hit) await cache.delete(key);
    } catch { cache=null; }
    const response=await fetch(request);
    if(!cache) return response;
    try {
        if(await verified(response,hash)) {
            await cache.put(key,response.clone());
            const keys=await cache.keys();
            const engines=keys.filter(k=>k.url.endsWith(".wasm"));
            const stale=new Set([...keys.slice(0,-60),...engines.slice(0,-6)]);
            await Promise.all([...stale].map(k=>cache.delete(k)));
        }
    } catch { /* Sin cuota o almacenamiento. El recurso de red sigue disponible. */ }
    return response;
}
self.addEventListener("fetch",event=>{
    const req=event.request, asset=allowed.get(req.url);
    if (!asset || req.method!=="GET" || req.headers.has("Range") || req.headers.has("Authorization")
        || req.cache==="no-store" || req.mode==="navigate") return;
    event.respondWith(shared(req,asset));
});

// Avisos con el juego cerrado. public/push.mjs deja anotada la cuenta y la borra al cerrar sesión.
const gameRoot=new URL("../",scopeURL).href;
async function pushAccount() {
    try { return await (await (await caches.open("joey-push-v1")).match(gameRoot+".joey-push/cuenta"))?.text() ?? ""; }
    catch { return ""; }
}
async function receive(data) {
    const uid=await pushAccount();
    if(!uid || (data.para && data.para!==uid)) return;
    if(data.tipo==="ranked_fin") {
        for(const n of await self.registration.getNotifications({tag:"ranked"})) if(n.data?.clave===data.clave) n.close();
        return;
    }
    // La versión anunciada es la de Android. La web se actualiza sola.
    if(!data.titulo || data.tipo==="version") return;
    const pages=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    if(data.tipo!=="dev" && pages.some(p=>p.url.startsWith(gameRoot) && p.visibilityState==="visible")) return;
    // Un aviso por tipo. Mensajes, turnos y torneos se separan por clave.
    const tag=["mensaje","turno","dev","torneo"].includes(data.tipo) ? data.tipo+":"+data.clave : String(data.tipo);
    await self.registration.showNotification(data.titulo,{body:data.texto||"",tag,renotify:true,lang:"es",
        icon:new URL("joey-192.png",scopeURL).href,data:{tipo:data.tipo,clave:data.clave}});
}
self.addEventListener("push",event=>{
    let data;
    try { data=event.data.json().data; } catch { return; }
    if(data) event.waitUntil(receive(data));
});
self.addEventListener("notificationclick",event=>{
    event.notification.close();
    const {tipo,clave}=event.notification.data||{};
    event.waitUntil((async()=>{
        const pages=await self.clients.matchAll({type:"window",includeUncontrolled:true});
        const open=pages.find(p=>p.url.startsWith(gameRoot));
        if(open) return open.focus();
        // La raíz lleva a la versión vigente y conserva el código del torneo.
        return self.clients.openWindow(gameRoot+(tipo==="torneo" && /^[A-Z]{6}$/.test(clave) ? "?torneo="+clave : ""));
    })());
});
