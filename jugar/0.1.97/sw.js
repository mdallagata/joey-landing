const assets={"archive.mjs":"77cbd0782ae476a41fb573c57469c6e6e82bed616989b572cb52a384d0960e75","audio.mjs":"ba048da483d6268bcadfd47ea50b504b8e5db11122ebd41b0b75c629a7769743","click.mjs":"bb13ab19f0f4e8699cc47ba9dcb8b9fc8944ef6a9ae906de436a74345332d668","cloud.mjs":"66d5f481b505c3b04abb276637b03336ebe351ea51fa961731624c4c20dbf579","duel.mjs":"aab9a9692d81d5072d1706d31b0cc2b28ece05442e9ee5184808a820f9785b76","duel.wasm":"e6e34e6242d34f45dc070a247b93873fb0bff74ea775b7b6be81146cb6ad80b3","estilo.css":"493aa1be46765d39af820df6b47a0ca89aac724d60c88783199f16b4182fe151","idioma.mjs":"0a762c379219ec69e3a8b6fc505531876e96bf3d92c0b6a4963d162633e33473","joey-192.png":"5e63f534d3946c1712e78676a3db7286d2e0fc0e7669929255edae282281d60a","joey-512.png":"ae5a86e74d34792b69544260eaf90b53e30b78f64527cc5fb10c81f75d7e39d1","joey.mjs":"c0532ee26946155a49c74ba7d8c2ee9d02ff5101d349e46ba665236555090ce3","joey.wasm":"45e6abd9bd2d274ccb90561db35d1fdcfbd434d4c2773080342f167954b844e6","main.mjs":"aadd40f485c31fbb2bffa44d805c6045839e6280e17eafc4a528fa781d14857f","news.mjs":"2cdd8abf329fe39facc69271d9460ac865607c63aa101136e37029834f5b8212","online-files.mjs":"da7168b580c969e75fc379a2e937e2ee3ed55f14e15fb324a64d52eaafc71802","pending.mjs":"bd4bbf2674fd5648961c27aa35487c115c47a5ae7dc199dd3851cead19fa3b01","profile-merge.mjs":"f7f79c3cf9d76fda6948b96a5413efc754b76c71c8c38710d2cf53aa858f1ecb","push.mjs":"fdd0a186da734586d9a1962fe9ef9e7c8609749c43f525230045d62b618c4408","report.mjs":"dafcd264ce944de3d75697fbd5f06f9d7797d92e1264e36d1df46daf5a4b730c"};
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
