import {hosted} from './policy.mjs'
import {bindZone} from './clock.mjs'
import {snapshot,merge,decode,encode,limit} from './backup.mjs'
import {project} from './wealth.mjs'
const el=id=>document.getElementById(id),version='0.11.0-beta'
const build=document.querySelector('meta[name=build]')?.content||'local-'+version
const policy=hosted?'Hosted demo · External feeds disabled pending permissions. Use synthetic research and paper trading.':'Local · Kraken spot and Bitstamp history require permitted access. Check Live Market for freshness. Bitstamp may deny access.'
const fields={capital:['Starting amount',10000],deposit:['Monthly contribution',100],target:['Target',1000000],rate:['Annual growth %',0],vol:['Annual log volatility %',10],years:['Years',10],floor:['Stop balance',1000]}
document.querySelector('header').insertAdjacentHTML('afterend',`
<div id="release" hidden role="status" class="panel"></div>
<div class="betaBar"><button class="secondary" id="openBeta">Guide &amp; settings</button><select id="displayZone" aria-label="Display timezone"></select><span id="accessNote"></span></div>
<section id="betaTools" class="panel" hidden>
<details id="tour" open><summary>Getting started</summary>
<p>1. Pick an available market or use the demo. 2. Describe a rule or choose Discover. 3. Let the app prepare available history. 4. Run research.</p>
<p>5. Read the verdict and compare changes. The final sample stays separate. 6. Test generic prop limits. 7. Create a paper account and start monitoring. 8. Check Strategy Health for weakening results.</p>
<p>Research only. Simulated outcomes cannot guarantee future results. Closing the app interrupts monitoring.</p>
<div class="actions"><button id="tourDemo">Run synthetic research</button><button id="skipTour" class="secondary">Skip guide</button></div></details>
<details id="vault"><summary>Backup, restore &amp; privacy</summary>
<p>Close other tabs, finish research and pause paper accounts. Export private settings, research, versions, exposure, health and journals. No raw market caches. Unencrypted JSON up to 32 MB. Anyone using this browser profile can see local data. Use only your own trusted backups. A checksum detects damage, not authorship.</p>
<button id="backup">Download backup</button><label>Preview a backup<input type="file" id="restoreFile" accept=".json"></label>
<p role="status" id="backupPreview"></p><button disabled id="merge">Merge and reload</button>
<p>New origins start empty. Transfer your file manually. No automatic sync. Public code is visible. Store backups privately.</p>
<a href="./reset.html">Erase local TradeLab data…</a></details>
<details id="wealth"><summary>Wealth scenarios</summary>
<div class="fields"><label>Currency units<select id="units"><option>USD</option><option>CAD</option></select></label>${Object.entries(fields).map(([id,[title,value]])=>'<label>'+title+'<input type="number" step="any" id="w-'+id+'" value="'+value+'"></label>').join('')}</div>
<p>1,000 repeatable scenarios with independent normal monthly log returns. Growth gives the compound rate at zero volatility. Add cash at month end, then check the target and stop at or below the floor. Drawdown measures balance declines including deposits. No currency conversion, taxes, fees or inflation. Separate from USD contracts and prop payouts. These assumptions do not predict wealth.</p>
<button id="project">Calculate scenarios</button><p id="projection" role="status"></p></details>
<details id="sources"><summary>Data Source Manager</summary>
<p><strong>Synthetic examples · Available offline</strong> — Try research, rule comparisons, health reviews, generic challenges and the MES paper exercise. No live prices. Advanced can also read your own permitted CSV file for historical study.</p>
<p id="krakenPolicy"></p><p id="bitstampPolicy"></p>
<p>There is no account linking. An existing provider subscription alone cannot enable access here. Hosted use needs permission for display, caching and automated analysis in your region.</p>
<details id="install"><summary>Install the app</summary><p>Open the HTTPS site in Edge or Chrome and choose Install app on Windows or Add to Home screen on Android. On iPhone or iPad use Safari → Share → Add to Home Screen. Availability varies. Offline reopening needs a successful first load. Fresh market data requires connectivity.</p></details>
<label>Futures setup<select id="futureChoice"><option>NQ</option><option>ES</option><option>MNQ</option><option>MES</option></select></label>
<p id="entitlement"></p><p>Do not enter credentials. The MES exercise is synthetic. Generic prop profiles need product and phase verification.</p></details>
<details id="about"><summary>About, updates &amp; feedback</summary>
<p id="buildInfo"></p><p id="storageInfo"></p><p>What’s new · Toronto display time, portable backups and wealth scenarios. Reopen saved reports after changing zones. Audit IDs, raw records and fixed UTC research buckets retain their original times.</p>
<p>Stuck? Check storage, network and provider access. Back up before changing profile. Finish research, pause paper trading and close all tabs to apply a waiting update.</p>
<label>Feedback category<select id="category"><option>Bug</option><option>Confusing controls</option><option>Calculation discrepancy</option><option>Missing instrument</option><option>Prop rule discrepancy</option><option>Feature request</option><option>Trading requirement</option></select></label>
<p>Generate a report and inspect it before downloading. Send it yourself with steps, expected and actual results. Omit credentials and private records.</p>
<button id="diagnose">Generate diagnostic report</button><pre id="diagnostic"></pre><button id="exportDiagnostic" disabled>Download reviewed report</button></details></section>`)
el('accessNote').textContent=policy
el('krakenPolicy').textContent='Kraken spot · '+(hosted?'Unavailable here pending permission for Canadian use.':'BTC/USD and ETH/USD recent history and streaming trades. Connect only if your local terms permit it.')
el('bitstampPolicy').textContent='Bitstamp · '+(hosted?'Unavailable here pending permission and reliable access.':'Historical candles only where permitted. HTTP 403 means the provider refused access. Use Restore for existing history.')
el('buildInfo').textContent='TradeLab AI v'+version+' · '+build+' · '+policy
bindZone(el('displayZone'))
const tools=el('betaTools')
try{tools.hidden=localStorage.getItem('tradelab.tour')==='done'}catch{}
function closeGuide(){tools.hidden=true;try{localStorage.setItem('tradelab.tour','done')}catch{}}
el('openBeta').onclick=()=>tools.hidden?tools.hidden=false:closeGuide()
el('skipTour').onclick=closeGuide
el('tourDemo').onclick=()=>{closeGuide();el('mode').value='simple';el('mode').dispatchEvent(new Event('change'));el('demoNow').click()}
el('futureChoice').onchange=()=>el('entitlement').textContent=el('futureChoice').value+' · Unavailable. Requires an authorized CME feed, dated contract, verified session calendar and secure provider adapter.'
el('futureChoice').onchange()
if(hosted){
  for(const k of ['guideSource','paperMarket']){
    for(const option of el(k).options)option.disabled=option.value!=='Synthetic'
    if(k==='paperMarket')el(k).value='Synthetic'
  }
  for(const k of ['connect','download']){el(k).disabled=true;el(k).textContent='Disabled in hosted demo'}
}
function download(text,name){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([text],{type:'application/json'}))
  link.download='TradeLab-'+name+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
let pending
const note=s=>el('backupPreview').textContent=s
function safe(fn){return async()=>{try{await fn()}catch(e){note('Unable to finish. '+e.message+' Check storage and file compatibility. If interrupted, retry the same file.')}}}
el('backup').onclick=safe(async()=>{download(await encode(await snapshot()),'backup');note('Backup generated. Keep it private.')})
el('restoreFile').onchange=safe(async()=>{
  pending=null;el('merge').disabled=true
  const file=el('restoreFile').files[0]
  if(!file||file.size>limit)throw Error('Choose a backup up to 32 MB.')
  const data=await decode(await file.text())
  if(file!==el('restoreFile').files[0])return
  pending=data
  note('Checksum verified · '+data.build+' · '+Object.keys(data.settings).length+' preferences · '+Object.values(data.records).flatMap(x=>Object.entries(x).map(([key,rows])=>rows.length+' '+key)).join(' · '))
  el('merge').disabled=false
})
el('merge').onclick=safe(async()=>{
  if(!pending||!confirm('Add missing records, replace included settings and reload? Conflicting IDs stop import. Finish work and close other tabs first.'))return
  el('merge').disabled=true
  await merge(pending);location.reload()
})
el('wealth').oninput=()=>el('projection').textContent=''
el('project').onclick=()=>{
  try{
    const r=project(Object.fromEntries(Object.keys(fields).map(k=>[k,el('w-'+k).valueAsNumber])))
    const show=(values,f=1)=>values.map(x=>(x*f).toLocaleString('en-CA',{maximumFractionDigits:2})).join(' / ')
    el('projection').textContent='Target reached in '+r.hits+' of 1,000 paths. Floor reached in '+r.ruins+'. 5th / median / 95th percentiles · Ending '+el('units').value+' '+show(r.balance)+' · Maximum drawdown % '+show(r.draw,100)+' · Longest losing months in a row '+show(r.loss)
  }catch(e){el('projection').textContent=e.message}
}
const features={secure:isSecureContext,storage:!!window.indexedDB,worker:!!window.Worker,offline:'serviceWorker' in navigator,locks:!!navigator.locks}
el('storageInfo').textContent='Browser checks · '+Object.entries(features).map(([k,v])=>k+' '+(v?'available':'unavailable')).join(' · ')
navigator.storage?.estimate().then(s=>el('storageInfo').textContent+=' · Origin usage '+Math.ceil(s.usage/1048576)+' MiB').catch(()=>{})
el('category').onchange=()=>{el('diagnostic').textContent='';el('exportDiagnostic').disabled=true}
el('diagnose').onclick=()=>{
  el('diagnostic').textContent=JSON.stringify({version,build,features,hosted,online:navigator.onLine,category:el('category').value},null,2)
  el('exportDiagnostic').disabled=false
}
el('exportDiagnostic').onclick=()=>download(el('diagnostic').textContent,'diagnostic')
if(features.offline)navigator.serviceWorker.ready.then(reg=>{
  function notice(){
    if(!reg.waiting)return
    el('release').hidden=false
    el('release').textContent='Update ready. Finish research, pause paper accounts, close every TradeLab window and reopen. Local records stay on this device.'
    const channel=new MessageChannel()
    channel.port1.onmessage=e=>el('release').textContent+=' · '+e.data
    reg.waiting.postMessage('version',[channel.port2])
  }
  notice()
  function watch(){
    const worker=reg.installing
    worker?.addEventListener('statechange',()=>{
      if(worker.state==='redundant'){
        el('release').hidden=false
        el('release').textContent='Update incomplete. Keep this version and retry online later.'
      }else notice()
    })
  }
  reg.addEventListener('updatefound',watch);watch()
})
