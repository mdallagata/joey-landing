const assets={"archive.mjs":"77cbd0782ae476a41fb573c57469c6e6e82bed616989b572cb52a384d0960e75","audio.mjs":"ba048da483d6268bcadfd47ea50b504b8e5db11122ebd41b0b75c629a7769743","cloud.mjs":"53e9f8d1a6d6308f20a389336d9ad5ea54237ea1be5a63c0a8fe315cc34a5ba1","duel.mjs":"ee5ec6336f77d0601137cd23c0fd76800348556005f2fd3a0ff2423c135fdcc8","duel.wasm":"e20385274a9d4d1d51328edfcfd06f4a0a26a217ec0f71edc2912e49ce2575d7","estilo.css":"493aa1be46765d39af820df6b47a0ca89aac724d60c88783199f16b4182fe151","joey-192.png":"5e63f534d3946c1712e78676a3db7286d2e0fc0e7669929255edae282281d60a","joey-512.png":"ae5a86e74d34792b69544260eaf90b53e30b78f64527cc5fb10c81f75d7e39d1","joey.mjs":"b09980e672eee58421a161b94339e4fd6e3c4e781bed185590726fda5e6eb819","joey.wasm":"3d894d3ba6d308032373b293ffa1b475bc4cf10d97dd6cc6d02f89ffa6db6781","main.mjs":"473c7cab00bcb054c2d08bc489853e4cfb4fcb7385fbd1522ae5fd0f9dfbdc43","news.mjs":"484753e3a9088b12ea94a3c65852015905c46b066ebf1cd56ef41c8d32a43a6e","online-files.mjs":"c729c36da8b5423cdcdfd29720c76bf129928c64f3d1c565701edbdf384c3f22","report.mjs":"67782f0e9e09c171a0840c3ada1bf49d8d23ab6be4df2f921aacb4a660143ca0"};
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
