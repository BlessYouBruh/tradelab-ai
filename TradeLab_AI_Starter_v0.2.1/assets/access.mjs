import {products,ticks} from './futures.mjs'
import {end,label,bucket,roll} from './frames.mjs'
import {intervals} from './edge.mjs'
export const proxies={NAS100:['NAS100','US100','USATECH','USATECHIDXUSD','NSX/USD'],US500:['US500','SPX500','USA500','USA500IDXUSD','SPX/USD']}
export function inspectCSV(text,{market,symbol,minutes,side,start,until}){
  const future=Object.hasOwn(products,market)
  if(!future&&!Object.hasOwn(proxies,market)||!intervals.includes(minutes)||!(start<until))throw Error('Check market, interval and UTC dates')
  if(future?(!new RegExp('^'+market+'[HMUZ]\\d{2}$').test(symbol)||side!=='Trades'):!proxies[market].includes(symbol)||!['Ask','Bid','Mid'].includes(side))throw Error('Check delivery symbol and price side. Use dated futures or a matching proxy quote.')
  const [header,...lines]=text.trim().split(/\r?\n/)
  if(header!=='utc,open,high,low,close,volume'||!lines.length)throw Error('Expected utc,open,high,low,close,volume')
  const rows=[]
  let gaps=0,last=-Infinity
  for(const line of lines){
    const [iso,...fields]=line.split(','),t=Date.parse(iso)
    const [o,h,l,c,v]=fields.map(Number)
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.000)?Z$/.test(iso)||!Number.isFinite(t)||new Date(t).toISOString().slice(0,19)!==iso.slice(0,19)||t<=last||fields.length!==5||fields.some(f=>!f.trim()||!Number.isFinite(Number(f)))||v<0||l<=0||h<Math.max(o,c)||l>Math.min(o,c)||minutes<1440&&t!==bucket(t,minutes))throw Error('Check chronology, duplicates, UTC alignment and price bounds')
    if(future){[o,h,l,c].forEach(ticks);if(!Number.isSafeInteger(v))throw Error('Invalid contract volume')}
    last=t
    if(t<start||end(t,minutes)>Math.min(Date.now(),until))continue
    if(rows.length&&end(rows.at(-1).t,minutes)!==t)gaps++
    rows.push({t,o,h,l,c,v})
  }
  if(rows.length<2)throw Error('No usable closed bars for these dates')
  return {rows,gaps}
}
export function access(){
  const id=k=>document.getElementById(k)
  document.querySelector('.dashTitle').insertAdjacentHTML('afterend',`<div id="accessDesk"><div class="instrument"><select id="focusMarket" aria-label="Research market"><optgroup label="CME · permission required"><option>NQ</option><option>ES</option><option>MNQ</option><option>MES</option></optgroup><optgroup label="Research proxies"><option>NAS100</option><option>US500</option></optgroup></select><span id="contractInfo"></span><button id="setupDesk" class="secondary">Prepare history</button></div>
  <details id="permission"><summary>Data access &amp; trader setup</summary>
  <p>Confirm Ontario access, automated research, caching and prop use with your provider. No account connection or password needed. Plans stay in this profile. No verified firm rules or live feed.</p>
  <div class="fields">${['Firm','Evaluation product','Broker or platform','Data entitlement'].map((x,i)=>'<label>'+x+'<input maxlength="90" id="person'+i+'"></label>').join('')}</div>
  <button class="secondary" id="storeDesk">Save locally</button>
  <p>Use a permitted file for private preview, or choose Run a demo above to practice the complete workflow. Review the strategy, test timeframes, check risk, simulate a challenge, then paper trade and review health.</p>
  <details><summary>Authorized CSV preview · up to 12 MB</summary><p>Use UTC bar starts ending in Z. Header <code>utc,open,high,low,close,volume</code>. Individual unadjusted trades or one proxy quote side only. No continuous rolls. Preview stays in memory and excludes the final 20%. Exchange calendar and holidays unverified. No execution.</p>
  <div class="fields"><label>Source provider<input id="originName" maxlength="80"></label><label>Source symbol<input id="originSymbol" placeholder="NQH26 or US100"></label><label>Price side<select id="priceSide"><option>Trades</option><option>Bid</option><option>Ask</option><option>Mid</option></select></label>
  <label>Native resolution<select id="previewFrame">${intervals.map(m=>'<option value="'+m+'">'+label(m)+'</option>').join('')}</select></label>
  <label>First UTC date<input type="date" id="utcStart" value="2021-01-01"></label><label>Last UTC date<input type="date" id="utcEnd" value="2026-12-31"></label></div>
  <label><input type="checkbox" id="rights"> I have permission for private research and confirm the source description.</label><input type="file" accept=".csv" id="privateBars"><button id="readBars">Check file</button><button id="dropBars" class="secondary">Clear preview</button>
  <p role="status" id="previewNote"></p></details></details></div>`)
  const hashes={
    NQ:'16b247ef74a58fe42d9a4b47d11ce8d4d1d3fc3c5a9bfedbceb5f63cd2dff5af',
    ES:'6f6d44555203bc6f9a0498aa2373060f2dfc9176b967f1b0b5f27857f4b00f91',
    MNQ:'dbb69b3cb9f25907c6b3aee759815838df00b8e11801449162d598e79e409c99',
    MES:'ec2f639f98575d31087dbd7fe8ea1b791e8c5ad8e2375b77158d38aa5460b567'
  }
  const desktop=location.hostname==='tradelab.example'
  id('permission').querySelector('summary').insertAdjacentHTML('afterend',`<section id="localSample">
   <h3>Private historical sample · April 6–10, 2026</h3>
   <p>MarketParquet continuous series · ratio adjusted · chart only. No trades, contract P&amp;L or prop evaluation. Final 20% excluded. Higher bars use complete UTC buckets within the same session.</p>
   <div class="instrument">${desktop?'<button id="loadLocal">Load local sample</button>':'<label>Select the matching private sample JSON<input type="file" id="localFile" accept=".json"></label>'}
   <select id="sampleLens" aria-label="Preview candle length" disabled>${[1,2,3,5,10,15,30,60,120,240].map(m=>'<option value="'+m+'">'+label(m)+'</option>').join('')}</select><button class="secondary" id="unload">Close sample</button></div><p role="status" id="sampleStatus"></p></section>`)
  let adjusted
  function view(){
    if(!adjusted)return
    const m=+id('sampleLens').value
    const rows=roll(adjusted,1,m)
    id('sampleStatus').textContent='6,540 one-minute bars · '+rows.length+' included '+label(m)+' bars · 4 session gaps · partial edges excluded'
    window.dispatchEvent(new CustomEvent('previewbars',{detail:{rows,meta:{venue:'Adjusted · chart only',symbol:id('focusMarket').value+' / '+label(m)}}}))
    id('studyName').scrollIntoView({block:'center'})
  }
  async function local(){
    const symbol=id('focusMarket').value,token=++revision
    try{
      if(!Object.hasOwn(hashes,symbol))throw Error('No proxy sample')
      const file=desktop?new Blob([atob(window.privateSample?.[symbol]||'')]):id('localFile').files[0]
      if(!file||file.size>500000||file.ok===false)throw Error()
      const bytes=await file.arrayBuffer()
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
      if(token!==revision)return
      if(hash!==hashes[symbol])throw Error()
      adjusted=JSON.parse(new TextDecoder().decode(bytes)).slice(0,5232).map(([t,o,h,l,c,v])=>({t,o,h,l,c,v}))
      id('sampleLens').disabled=false
      view()
    }catch{id('sampleStatus').textContent='Matching local file unavailable. This preview requires a private, verified sample for '+symbol+'.'}
  }
  if(desktop)id('loadLocal').onclick=local
  else id('localFile').onchange=local
  id('sampleLens').onchange=view
  id('unload').onclick=()=>clear()
  let data={}
  try{data=JSON.parse(localStorage.getItem('tradelab.desk'))||{}}catch{}
  if([...id('focusMarket').options].some(x=>x.value===data.market))id('focusMarket').value=data.market
  for(let i=0;i<4;i++)id('person'+i).value=data[i]||''
  id('previewFrame').value=1
  id('storeDesk').onclick=()=>{
    const next={market:id('focusMarket').value}
    for(let i=0;i<4;i++)next[i]=id('person'+i).value
    try{localStorage.setItem('tradelab.desk',JSON.stringify(next));id('storeDesk').textContent='Saved locally'}catch{id('storeDesk').textContent='Unable to save'}
  }
  id('setupDesk').onclick=()=>id('permission').open=!id('permission').open
  let revision=0
  const clear=()=>{
    revision++;adjusted=null;id("sampleLens").disabled=true;id("sampleStatus").textContent="";if(!desktop)id("localFile").value=""
    id('previewNote').textContent='';id('privateBars').value=''
    window.dispatchEvent(new CustomEvent('previewbars'))
  }
  id('dropBars').onclick=clear
  for(const name of ['originName','originSymbol','previewFrame','priceSide','rights','utcStart','utcEnd','privateBars'])id(name).addEventListener('input',()=>revision++)
  id('focusMarket').onchange=()=>{
    const market=id('focusMarket').value,value=products[market]
    id('contractInfo').textContent=(value?'CME · $'+value+'/point · $'+(value/4).toFixed(2)+' per 0.25 tick':'Index proxy only · no CME fills')+' · Permission required'
    id('localSample').hidden=!value
    id('priceSide').value=value?'Trades':'Bid'
    clear()
  }
  id('focusMarket').onchange()
  id('permission').insertAdjacentHTML('beforeend','<button id="sizeChoice" class="secondary">Check futures risk</button>')
  id('sizeChoice').onclick=()=>{const root=id('sizeForm').elements.root;root.value=products[id('focusMarket').value]?id('focusMarket').value:'';root.dispatchEvent(new Event('input',{bubbles:true}));showView('strategy');id('riskSimple').scrollIntoView()}
  id('readBars').onclick=async()=>{
    const file=id('privateBars').files[0],token=++revision
    try{
      if(!id('rights').checked||!file||file.size>12*1024*1024||!id('originName').value.trim())throw Error('Confirm rights, identify the provider and choose a file up to 12 MB.')
      const market=id('focusMarket').value,symbol=id('originSymbol').value.trim().toUpperCase(),side=id('priceSide').value
      const config={market,symbol,side,minutes:+id('previewFrame').value,start:Date.parse(id('utcStart').value),until:Date.parse(id('utcEnd').value)+86400000}
      const source=id('originName').value
      const raw=await file.arrayBuffer()
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('')
      if(token!==revision)return
      const {rows,gaps}=inspectCSV(new TextDecoder().decode(raw),config)
      id('previewNote').textContent=rows.length+' bars · '+new Date(rows[0].t).toISOString()+' – '+new Date(rows.at(-1).t).toISOString()+' · '+gaps+' discontinuities including closures · SHA-256 '+hash
      window.dispatchEvent(new CustomEvent('previewbars',{detail:{rows:rows.slice(0,Math.floor(.8*rows.length)),meta:{venue:source+' · '+(products[market]?'Individual':'Proxy')+' '+side,symbol}}}))
    }catch(e){id('previewNote').textContent=e.message}
  }
}
