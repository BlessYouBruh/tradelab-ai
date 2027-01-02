const CACHE='tradelab-shell-1.0.0';const FILES=['./assets/alerts20.mjs','./assets/intelligence.mjs','./assets/patterns.mjs','./assets/fusion.mjs','./assets/benchmark18.mjs','./assets/risk17.mjs','./assets/center17.mjs','./assets/session16.mjs','./assets/replay16.mjs','./assets/contract-study.mjs','./assets/contract-worker.mjs','./assets/contract-ui.mjs','./assets/pine.mjs','./assets/supply.mjs','./assets/companion.mjs','./assets/limits.mjs','./assets/online.mjs','./assets/online-ui.mjs','./assets/firms.mjs','./assets/firms-ui.mjs','./assets/evidence.mjs','./assets/display.woff2','./assets/display-LICENSE.txt','./assets/preview.css','./assets/orbit.mjs','./assets/bounds.mjs','./assets/access.mjs','./assets/edge.mjs','./assets/edge-worker.mjs','./assets/edge-ui.mjs','./assets/brand.svg','./assets/inter.woff2','./assets/identity.css','./assets/workspace.mjs','./assets/canada.mjs','./reset.html','./assets/reset.mjs','./assets/beta.mjs','./assets/backup.mjs','./assets/wealth.mjs','./assets/clock.mjs','./assets/policy.mjs','./assets/paper.mjs','./assets/paper-ui.mjs','./assets/paper-store.mjs','./assets/paper-overlay.mjs','./assets/health.mjs','./assets/health-ui.mjs','./assets/regimes.mjs','./assets/discovery.mjs','./assets/search-ui.mjs','./assets/simple.css','./assets/simple-ui.mjs','./assets/guide.mjs','./assets/guided.mjs','./assets/guide-worker.mjs','./assets/preload.mjs','./assets/challenge.mjs','./assets/risk.mjs','./assets/lab.mjs','./assets/quant.mjs','./assets/quant-worker.mjs','./assets/futures.mjs','./assets/tape.mjs','./assets/frames.mjs','./assets/rules.mjs','./assets/simulator.mjs','./assets/studio.mjs','./assets/report.mjs','./assets/research-worker.mjs','./assets/charts.mjs','./assets/plot.mjs','./assets/database.mjs','./assets/market.mjs','./assets/feed.mjs','./','./index.html','./assets/style.css','./assets/engine.js','./assets/app.js','./manifest.webmanifest','./assets/icon-192.png','./assets/icon-512.png']
const expected=null
const urls=FILES.map(f=>new URL(f,self.registration.scope).href)
async function checked(request){
  const response=await fetch(request,{cache:'reload',redirect:'error'})
  if(!response.ok)throw Error('Incomplete shell')
  if(expected){
    const path=FILES[urls.indexOf(request.url)].slice(2)||'index.html'
    const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer())
    const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
    if(expected[path]!==hash)throw Error('Mixed build. Retry after publication finishes.')
  }
  return response
}
async function install(){
  const cache=await caches.open(CACHE)
  const entries=await Promise.all(urls.map(async url=>[url,await checked(new Request(url))]))
  await Promise.all(entries.map(([url,res])=>cache.put(url,res)))
}
self.addEventListener('install',e=>e.waitUntil(install()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==CACHE&&k.startsWith('tradelab-shell-')){
    const old=await caches.open(k)
    if(await old.match(self.registration.scope))await caches.delete(k)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!urls.includes(e.request.url))return
  e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request))||checked(e.request)))
})
self.addEventListener('message',event=>{
  if(event.data==='version')event.ports[0]?.postMessage(CACHE)
})
