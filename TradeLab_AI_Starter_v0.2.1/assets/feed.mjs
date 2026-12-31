import {aggregate,monitor} from './market.mjs'
import {bounds,migrate,read,remove,sync} from './database.mjs'
import {plot} from './plot.mjs'
const el=id=>document.getElementById(id)
const iso=t=>new Date(t).toISOString()
let controller,stop
function reset(){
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
  el('interval').lastElementChild.disabled=el('venue').value==='Bitstamp'
  if(el('interval').selectedOptions[0]?.disabled)el('interval').value='1440'
  reset()
  save()
}
async function usage(){
  const s=await navigator.storage?.estimate().catch(()=>null)
  el('usage').textContent=s?'Site storage · '+(s.usage/1048576).toFixed(2)+' MiB used of '+Math.floor(s.quota/1048576)+' MiB quota':'Storage estimate unavailable'
}
function coverage(rows,step){
  if(!rows.length)return 'No confirmed candles'
  const first=rows[0].t,last=rows.at(-1).t
  return rows.length+' closed candles · '+iso(first).slice(0,16)+' — '+iso(last).slice(0,16)+' UTC · '+((last-first)/step+1-rows.length)+' missing inside range'
}
async function acquire(local){
  reset()
  save()
  const cfg=config(),step=cfg.minutes*60000
  const signal=(controller=new AbortController()).signal
  busy(true)
  try{
    await ready
    signal.throwIfAborted()
    const [start,end]=bounds(cfg,el('from').value,el('to').value)
    const rows=local?await read(cfg,start,end):await sync(cfg,start,end,signal,text=>{if(!signal.aborted)el('status').textContent=text})
    signal.throwIfAborted()
    const missing=rows.length&&(rows.at(-1).t-rows[0].t)/step+1!==rows.length
    const partial=rows.length&&(start&&rows[0].t!==start||rows.at(-1).t!==end)
    historical.set(rows)
    const ok=rows.length>=300&&!missing
    if(ok)load(rows,false)
    el('status').textContent=cfg.venue+' · '+cfg.symbol+' · '+cfg.minutes+' min · '+(local?'IndexedDB':'Synced')+'\n'+coverage(rows,step)+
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
  if(!cfg.symbol){el('forget').textContent='Choose a market first';return}
  if(!confirm('Delete all saved '+cfg.venue+' '+cfg.symbol+' '+cfg.minutes+' min candles?'))return
  reset()
  if(cfg.venue==='Kraken'&&cfg.symbol===el('instrument').value&&cfg.minutes===+el('frame').value)disconnect()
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
  const symbol=el('instrument').value,minutes=+el('frame').value,step=minutes*60000
  if(!symbol){el('ticker').textContent='Choose a market first';return}
  authorized=true
  save()
  const cfg={venue:'Kraken',symbol,minutes},signal=(session=new AbortController()).signal
  el('connect').disabled=true
  el('disconnect').disabled=false
  let forming,loading=false,closed=0,nextCheck=0
  async function refresh(){
    if(loading||signal.aborted)return
    loading=true
    nextCheck=Date.now()+15000
    try{
      await ready
      signal.throwIfAborted()
      const rows=await sync(cfg,undefined,undefined,signal,()=>{})
      signal.throwIfAborted()
      closed=rows.at(-1)?.t||0
      if(forming?.t<=closed)forming=null
      live.set(rows)
      live.update(forming)
      el('coverage').textContent=coverage(rows,step)+' · forming OHLCV includes received trades only'
    }catch(e){if(!signal.aborted)el('coverage').textContent='Closed candle sync failed · '+e.message}
    finally{loading=false;usage()}
  }
  el('coverage').textContent='Synchronizing confirmed candles…'
  refresh()
  stop=monitor(symbol,({state,status,last,gap,timing})=>{
    el('connection').textContent='Kraken spot · '+symbol+' · '+minutes+' min · '+state+' · '+status+' · WAIT'
    el('ticker').textContent=last?'$'+last.price.toLocaleString('en-US',{maximumFractionDigits:8})+' · '+status:'WAIT · '+state
    el('quote').textContent=el('connection').textContent+(last?
      '\n'+(last.snapshot?'Snapshot':'Stream')+' · exchange '+iso(last.t)+' · received '+iso(last.received):'')+
      (timing?'\nExchange minus device ≈ '+timing.offset+' ms · subscription round trip '+timing.roundTrip+' ms':'\nClock offset unavailable')+
      '\nOne-way network latency unknown.'+(gap?' Possible trade gap. Only closed bars are reconciled.':'')
    if(state==='Connected'&&Date.now()>nextCheck&&closed+2*step<=Date.now())refresh()
  },WebSocket,globalThis,trade=>{
    if(trade.t<closed+step)return
    forming=aggregate(forming,trade,step)
    live.update(forming)
  },()=>{forming=null;refresh()})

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
