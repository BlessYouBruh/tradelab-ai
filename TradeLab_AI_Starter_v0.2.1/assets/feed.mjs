import {frames,label,native,duration,bucket,end,roll,missing as gaps} from './frames.mjs'
import {aggregate,monitor} from './market.mjs'
import {bounds,migrate,read,remove,sync} from './database.mjs'
import {plot} from './plot.mjs'
const el=id=>document.getElementById(id)
const iso=t=>new Date(t).toISOString()
for(const id of ['frame','interval']){
  const select=el(id)
  select.replaceChildren()
  for(const m of frames){
    const option=new Option(label(m)+(m<0?' · live trades only':''),m)
    option.disabled=id==='interval'&&m<0
    select.add(option)
  }
  select.value='1440'
}
let controller,stop
function reset(){
  window.dispatchEvent(new Event('datasetchange'))
  fileVersion++
  el("forget").textContent="Delete dataset"
  controller?.abort()
  controller=null
  data=[]
  lastTrades=[]
  lastResearch=null
  synthetic=false
  clearResearchDisplay()
  el('propReport').textContent=el('verdict').textContent='WAIT — load data and run a test.'
  el('status').textContent='No dataset loaded.'
  el('run').disabled=el('export').disabled=true
  historical.set([])
  el('previewResult').textContent=''
  busy(false)
}
function busy(value){
  for(const id of ['download','restore','demo','csv','forget'])el(id).disabled=value
  el('cancel').hidden=!value
}

const historical=plot(el('historical')),live=plot(el('liveChart'))
const ready=migrate().catch(()=>{})
const fields=['venue','pair','interval','from','to','instrument','frame']
let authorized=false
function save(){
  try{localStorage.setItem('tradelab.market.v4',JSON.stringify({authorized,...Object.fromEntries(fields.map(k=>[k,el(k).value]))}))}
  catch{el('connection').textContent='Preferences unavailable · session only'}
}
function config(){
  return {venue:el('venue').value,symbol:el('pair').value,minutes:+el('interval').value}
}
function selection(){
  for(const o of el('interval').options){
    const m=+o.value,base=native(el('venue').value,m)
    if(m>0)o.textContent=label(m)+(m===base?' · native':' · from '+label(base))
  }
  estimate()
  reset()
  save()
}
function estimate(){
  const cfg=config()
  cfg.minutes=native(cfg.venue,cfg.minutes)
  try{
    const [a,b]=bounds(cfg,el('from').value,el('to').value)
    const count=cfg.venue==='Kraken'?720:1+(b-a)/duration(cfg.minutes)
    el('estimate').textContent='Up to '+count.toLocaleString()+' source bars · roughly '+(count*180/1048576).toFixed(2)+' MiB download before compression at 180 bytes/bar. Indexed storage may use more.'
  }catch(e){el('estimate').textContent=e.message}
}
async function usage(){
  const s=await navigator.storage?.estimate().catch(()=>null)
  el('usage').textContent=s?'Site storage · '+(s.usage/1048576).toFixed(2)+' MiB used of '+Math.floor(s.quota/1048576)+' MiB quota':'Storage estimate unavailable'
}
function coverage(rows,step){
  if(!rows.length)return 'No confirmed candles'
  const first=rows[0].t,last=rows.at(-1).t
  return rows.length+' closed candles · '+iso(first).slice(0,16)+' — '+iso(last).slice(0,16)+' UTC · '+gaps(rows,step/60000)+' missing inside range'
}
async function acquire(local){
  reset()
  save()
  const cfg=config(),target=cfg.minutes,step=duration(target)
  cfg.minutes=native(cfg.venue,target)
  const signal=(controller=new AbortController()).signal
  busy(true)
  try{
    await ready
    signal.throwIfAborted()
    const [start,end]=bounds(cfg,el('from').value,el('to').value)
    const raw=local?await read(cfg,start,end):await sync(cfg,start,end,signal,text=>{if(!signal.aborted)el('status').textContent=text})
    signal.throwIfAborted()
    const rows=roll(raw,cfg.minutes,target)
    const missing=gaps(rows,target)
    const partial=rows.length&&(start&&rows[0].t!==start||rows.at(-1).t!==end)
    historical.set(rows)
    const ok=rows.length>=300&&!missing
    if(ok){
      load(rows,false)
      window.dispatchEvent(new CustomEvent('marketloaded',{detail:{...cfg,minutes:target,base:cfg.minutes}}))
    }
    el('status').textContent=cfg.venue+' · '+cfg.symbol+' · '+label(target)+(target===cfg.minutes?' native':' aggregated from '+label(cfg.minutes))+' · '+(local?'IndexedDB':'Synced')+'\n'+coverage(rows,step)+
      (partial?' · partial requested coverage':'')+(ok?' · research uses displayed closed bars only':' · testing requires 300 contiguous candles')
  }catch(e){
    if(!signal.aborted)el('status').textContent='History unavailable · '+e.message+' · Check selection, permissions or storage. Saved pages can be resumed.'
  }finally{if(!signal.aborted)busy(false);usage()}
}
el('download').onclick=()=>acquire(false)
el('restore').onclick=()=>acquire(true)
for(const k of fields.slice(0,5))el(k).onchange=selection
el('cancel').onclick=()=>{reset();el('status').textContent='Cancelled. Sync again to resume saved pages.'}
el('forget').onclick=async()=>{
  const cfg=config()
  cfg.minutes=native(cfg.venue,cfg.minutes)
  if(!cfg.symbol){el('forget').textContent='Choose a market first';return}
  if(!confirm('Delete all saved '+cfg.venue+' '+cfg.symbol+' '+cfg.minutes+' min candles?'))return
  reset()
  if(cfg.venue==='Kraken'&&cfg.symbol===el('instrument').value&&cfg.minutes===native('Kraken',+el('frame').value))disconnect()
  try{await ready;await remove(cfg);el('status').textContent='Dataset removed.';usage()}
  catch(e){el('status').textContent=e.message}
}
el('demo').addEventListener('click',reset,true)
el('csv').addEventListener('change',reset,true)
let session
function disconnect(forget=true){
  session?.abort()
  stop?.()
  session=stop=null
  live.set([])
  el('connection').textContent='Kraken spot · Disconnected · WAIT'
  el('quote').textContent='WAIT — no active stream.'
  el('current').textContent=el('instrument').value
  el('ticker').textContent='WAIT'
  el('coverage').textContent='Connect to load recent closed bars. Disconnect disables automatic startup.'
  el('connect').disabled=false
  el('disconnect').disabled=!authorized
  if(forget){authorized=false;el('disconnect').disabled=true;save()}
}
function connect(){
  disconnect(false)
  const symbol=el('instrument').value,minutes=+el('frame').value,step=duration(minutes)
  if(!symbol){el('ticker').textContent='Choose a market first';return}
  authorized=true
  save()
  const cfg={venue:'Kraken',symbol,minutes:native('Kraken',minutes)},signal=(session=new AbortController()).signal
  el('connect').disabled=true
  el('disconnect').disabled=false
  let observed=[],forming,loading=false,closed=0,nextCheck=0
  async function refresh(){
    if(minutes<0){el('coverage').textContent='Live trades only · partial observations, no historical recovery';return}
    if(loading||signal.aborted)return
    loading=true
    nextCheck=Date.now()+15000
    try{
      await ready
      signal.throwIfAborted()
      const rows=roll(await sync(cfg,undefined,undefined,signal,()=>{}),cfg.minutes,minutes)
      signal.throwIfAborted()
      closed=rows.at(-1)?.t||0
      if(forming?.t<=closed)forming=null
      live.set(rows)
      live.update(forming)
      el('coverage').textContent=coverage(rows,step)+(minutes===cfg.minutes?' · native':' · aggregated from '+label(cfg.minutes))+' · forming OHLCV includes received trades only'
    }catch(e){if(!signal.aborted)el('coverage').textContent='Closed candle sync failed · '+e.message}
    finally{loading=false;usage()}
  }
  el('coverage').textContent='Synchronizing confirmed candles…'
  refresh()
  stop=monitor(symbol,({state,status,last,gap,timing})=>{
    el('connection').textContent='Kraken spot · '+symbol+' · '+label(minutes)+' · '+state+' · '+status+' · WAIT'
    el('ticker').textContent=last?'$'+last.price.toLocaleString('en-US',{maximumFractionDigits:8})+' · '+status:'WAIT · '+state
    el('quote').textContent=el('connection').textContent+(last?
      '\n'+(last.snapshot?'Snapshot':'Stream')+' · exchange '+iso(last.t)+' · received '+iso(last.received):'')+
      (timing?'\nExchange minus device ≈ '+timing.offset+' ms · subscription round trip '+timing.roundTrip+' ms':'\nClock offset unavailable')+
      '\nOne-way network latency unknown.'+(gap?' Possible trade gap. Only closed bars are reconciled.':'')
    if(minutes>0&&state==='Connected'&&Date.now()>nextCheck&&end(end(closed,minutes),minutes)<=Date.now())refresh()
  },WebSocket,globalThis,trade=>{
    if(closed&&trade.t<end(closed,minutes))return
    const t=bucket(trade.t,minutes)
    if(minutes<0&&forming&&t>forming.t){
      observed.push({...forming,partial:'observed'})
      if(observed.length>720)observed.shift()
      live.set(observed)
    }
    forming=aggregate(forming,trade,step,t)
    live.update(forming)
  },()=>{forming=null;if(minutes<0){observed=[];live.set([])}refresh()})

}
el('connect').onclick=connect
el('disconnect').onclick=()=>disconnect()
el('instrument').onchange=()=>disconnect()
el('frame').onchange=()=>authorized?connect():save()
window.addEventListener('pagehide',()=>disconnect(false))
window.addEventListener('pageshow',e=>{if(e.persisted&&authorized)connect()})
window.addEventListener('offline',()=>disconnect(false))
window.addEventListener('online',()=>{if(authorized&&!session)connect()})
try{
  const saved=JSON.parse(localStorage.getItem('tradelab.market.v4'))
  if(saved){
    for(const k of fields)el(k).value=saved[k]
    authorized=saved.authorized===true&&!!el('instrument').value
  }
}catch{}
selection()
disconnect(false)
if(authorized&&navigator.onLine)connect()
usage()
function research(){
  el('researchState').textContent='Research · '+(lastResearch?(synthetic?'Synthetic':el('status').textContent.split('\n')[0])+' test viewed · '+el('propReport').textContent.split('\n').slice(0,2).join(' · '):'No current result · prop risk unevaluated')+' · WAIT'
}
new MutationObserver(research).observe(el('propReport'),{childList:true,subtree:true})
research()
