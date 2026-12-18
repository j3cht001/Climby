// Climby · offline use on GitHub Pages, including project subpaths.
// Only app code and versioned model files are eligible for Cache Storage.
const ROOT = self.registration.scope;
const INDEX = new URL('index.html',ROOT).href;
const PREFIX = 'climby:'+ROOT+':';
const CACHE = PREFIX+'20261218-1';
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/';
const assets = [
 'pose.js','pose_web.binarypb','pose_landmark_full.tflite',
 'pose_solution_packed_assets_loader.js','pose_solution_packed_assets.data',
 'pose_solution_simd_wasm_bin.js','pose_solution_simd_wasm_bin.wasm',
 'pose_solution_wasm_bin.js','pose_solution_wasm_bin.wasm'
].map(f=>CDN+f);
async function fill(){
  const cache=await caches.open(CACHE);
  const keys=new Set((await cache.keys()).map(r=>r.url));
  const missing=[INDEX,...assets].filter(path=>!keys.has(path));
  if(missing.length)await cache.addAll(missing.map(path=>new Request(path,{mode:'cors',credentials:'omit',cache:'reload'})));
}
self.addEventListener('install',event=>event.waitUntil(fill().then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim();
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
})()));
self.addEventListener('message',e=>{
  if(e.data!=='climby-check'||!e.ports[0])return;
  e.waitUntil(fill().then(()=>e.ports[0].postMessage('ready'),()=>e.ports[0].postMessage('failed')));
});
async function navigate(request){
  const cache=await caches.open(CACHE);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5500);
  try{
    const res=await fetch(request,{signal:controller.signal,cache:'no-cache'});
    if(res.ok&&res.headers.get('Content-Type')?.includes('text/html')){
      try{await cache.put(INDEX,res.clone())}catch{}
      return res;
    }
    return (await cache.match(INDEX))||res;
  }catch{
    return (await cache.match(INDEX))||Response.error();
  }finally{clearTimeout(timer)}
}
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  if(assets.includes(req.url)){
    e.respondWith(caches.open(CACHE).then(async c=>(await c.match(req.url,{ignoreVary:true}))||fetch(req)));
    return;
  }
  if(req.mode==='navigate'){
    const u=new URL(req.url);
    u.search='';u.hash='';
    if(u.href===ROOT||u.href===INDEX)e.respondWith(navigate(req));
  }
});
