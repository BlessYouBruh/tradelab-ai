import {hosted} from './policy.mjs'
import {stamp,dayKey} from './clock.mjs'
import {paperOverlay} from './paper-overlay.mjs'
import {liveRegime} from './regimes.mjs'
import {recent} from './preload.mjs'
import {scope,merge,reconstruct,events} from './tape.mjs'
import {frames,label,native,duration,bucket,end,roll,missing as gaps} from './frames.mjs'
import {aggregate,monitor} from './market.mjs'
import {bounds,migrate,read,remove,sync} from './database.mjs'
import {plot} from './plot.mjs'
const el=id=>document.getElementById(id)
const iso=stamp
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
  visibleRange=null
  historical.set([])
  el('previewResult').textContent=''
  busy(false)
}
function busy(value){
  for(const id of ['download','restore','demo','csv','forget'])el(id).disabled=value||(hosted&&id==='download')
  el('cancel').hidden=!value
}

const historical=plot(el('historical')),live=plot(el('liveChart'))
const overlay=paperOverlay(live)
let displayBars=[]
export const paperFeed={
  repaint(){
    const a=this.selected
    overlay(a?.instrument===el('instrument').value&&!a.demo?a:null,displayBars,+el('frame').value)
  }
}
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
  return rows.length+' closed candles · '+iso(first)+' — '+iso(last)+' · '+gaps(rows,step/60000)+' missing inside range'
}
let visibleRange
window.addEventListener('displayzone',()=>{
  const status=el('status')
  if(visibleRange&&status.textContent.includes(visibleRange.text)){
    const next=coverage(visibleRange.rows,visibleRange.step)
    status.textContent=status.textContent.replace(visibleRange.text,next)
    visibleRange.text=next
  }
})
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
    visibleRange={rows,step,text:coverage(rows,step)}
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
el('download').onclick=()=>{if(!hosted)acquire(false)}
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
let session,switchView,cleanup
const historyDepth=()=>+el('historyDepth').value||600
try{el('historyDepth').value=localStorage.getItem('tradelab.depth')||'600'}catch{}
el('historyDepth').onchange=()=>{
  remember('tradelab.depth',historyDepth())
  switchView?.()
}
const settings='tradelab.tape.v1'
const historyCache=new Map()
const scale=live.chart.timeScale()
const remember=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
const recall=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
const options=recall(settings)
if(options){
  el('retain').value=options.hours
  el('tapeLimit').value=options.limit
  el('follow').checked=options.follow
}
const limit=()=>+el('tapeLimit').value||20000
const hours=()=>+el('retain').value
const cutoff=()=>Date.now()-hours()*3600000
const warn=e=>el('tapeInfo').textContent='Trade cache unavailable · '+e.message
let saveRange=()=>{}
const classifyLive=liveRegime()
const condition=document.createElement('p')
condition.id='liveRegime'
el('coverage').after(condition)
function publishRegime(text){
  condition.textContent=text
  window.dispatchEvent(new CustomEvent('marketcondition',{detail:text}))
}
publishRegime('Market condition unknown · WAIT')
function disconnect(forget=true){
  paperFeed.offline?.('Feed disconnected')
  displayBars=[];paperFeed.repaint()
  publishRegime('Market condition unknown · disconnected · WAIT')
  saveRange()
  saveRange=()=>{}
  session?.abort()
  stop?.()
  session=stop=switchView=cleanup=null
  live.set([])
  el('connection').textContent=hosted?'Trading feeds disabled · WAIT':'Kraken spot · Disconnected · WAIT'
  el('quote').textContent='WAIT — no active stream.'
  el('current').textContent=el('instrument').value
  el('ticker').textContent='WAIT'
  el('coverage').textContent=hosted?'Live feeds require data permissions. Use a synthetic example.':'Connect to load recent closed bars. Disconnect disables automatic startup.'
  el('connect').disabled=hosted
  el('disconnect').disabled=!authorized
  if(forget){authorized=false;el('disconnect').disabled=true;save()}
}
function connect(){
  if(hosted)return
  disconnect(false)
  const symbol=el('instrument').value
  if(!symbol){el('ticker').textContent='Choose a market first';return}
  authorized=true
  save()
  const signal=(session=new AbortController()).signal
  el('connect').disabled=true
  el('disconnect').disabled=false
  let tape=[],pending=[],minutes,key,request,confirmed=[],origin='',dirty=true,loading=false
  let tradeLoad=false,lastFetch=0,tradeNote='Waiting for recent trades',firstPaint=true
  let nextCheck=0,lastTrim=0,offset=0,epoch=0,restore,revision=0
  function trim(){
    tape=merge(tape,[],limit(),hours()?cutoff():0)
    lastTrim=Date.now()
    if(hours())events(symbol,'trim',[],cutoff(),limit()).catch(warn)
  }
  function flush(){
    if(!pending.length)return
    const valid=merge([],pending,limit(),hours()?cutoff():0)
    pending=[]
    tape=merge(tape,valid,limit(),hours()?cutoff():0)
    dirty=true
    if(hours())events(symbol,'append',valid).catch(warn)
  }
  signal.addEventListener('abort',()=>{request?.abort();flush();trim()})
  const position=()=>({range:scale.getVisibleRange(),spacing:scale.options().barSpacing,logical:scale.getVisibleLogicalRange()})
  saveRange=()=>{if(key&&scale.getVisibleRange())remember('view.'+key,position())}
  function drawTape(){
    if(signal.aborted)return
    const now=Date.now()+offset
    const last=confirmed.at(-1)
    const subset=last?tape.filter(t=>t.t>=end(last.t,minutes)):tape
    const {bars,empty,unseen,breaks}=reconstruct(subset,minutes,now)
    const rows=confirmed.concat(bars).slice(-historyDepth())
    const view=restore||position()
    live.set(rows)
    displayBars=rows;paperFeed.repaint()
    if(rows.length){
      if(view?.range&&view.range.to>=rows[0].t/1000&&view.range.from<=rows.at(-1).t/1000){
        if(!el('follow').checked)scale.setVisibleRange(view.range)
        if(view.spacing)scale.applyOptions({barSpacing:view.spacing})
      }
      if(firstPaint&&!restore&&rows.length>1)scale.setVisibleLogicalRange({from:rows.length-Math.min(110,Math.max(35,rows.length)),to:rows.length+2})
      firstPaint=false
      if(el('follow').checked)scale.scrollToPosition(2,false)
      restore=null
    }
    el('coverage').textContent=minutes<0?
      tradeNote+' · '+rows.length+' buckets · '+empty+' empty between consecutive IDs · '+unseen+' unobserved · '+breaks+' sequence breaks. Unbounded gaps unknown.':
      origin+' · '+coverage(confirmed,duration(minutes))+(minutes===native('Kraken',minutes)?' · native':' · aggregated')+' · forming bars are partial'
    el('tapeInfo').textContent=tape.length+' unique events · ~'+(tape.length*.18).toFixed(1)+' KiB payload · '+(hours()?'local retention up to '+hours()+' h':'memory only')+' · last '+(tape.length?iso(tape.at(-1).t):'—')
    dirty=false
  }
  async function preload(){
    if(tradeLoad||signal.aborted||Date.now()-lastFetch<15000)return
    const token=epoch
    tradeLoad=true
    tradeNote='Loading recent trades…'
    dirty=true
    try{
      const trades=await recent(symbol,signal)
      if(signal.aborted||token!==epoch)return
      pending.push(...trades)
      flush()
      tradeNote='Kraken · '+trades.length+' recent trades · partial history'
    }catch(e){
      if(!signal.aborted)tradeNote='Partial observations only · '+e.message
    }finally{
      tradeLoad=false
      lastFetch=Date.now()
      if(!signal.aborted)drawTape()
    }
  }
  async function refresh(){
    if(minutes<0)return preload()
    if(loading||signal.aborted)return
    loading=true
    const current=revision,frame=minutes,controller=request=new AbortController()
    const cfg={venue:'Kraken',symbol,minutes:native('Kraken',frame)}
    nextCheck=Date.now()+15000
    try{
      await ready
      if(current!==revision||signal.aborted)return
      if(!confirmed.length){
        const cached=await read(cfg)
        if(current!==revision||signal.aborted)return
        confirmed=roll(cached,cfg.minutes,frame).slice(-2000)
        origin='Cached history'
        drawTape()
      }
      const rows=await sync(cfg,undefined,undefined,controller.signal,()=>{})
      if(current!==revision||signal.aborted)return
      confirmed=roll(rows,cfg.minutes,frame).slice(-2000)
      historyCache.set(key,confirmed)
      origin='Confirmed history'
      drawTape()
    }catch(e){if(!controller.signal.aborted){origin='Stale cache · '+e.message;drawTape()}}
    finally{if(current===revision)loading=false}
  }
  switchView=()=>{
    paperFeed.switch?.(+el('frame').value)
    publishRegime('Checking confirmed candles · WAIT')
    saveRange()
    revision++
    request?.abort()
    loading=false
    minutes=+el('frame').value
    key=scope(symbol)+'|'+minutes
    restore=recall('view.'+key)
    live.set([])
    scale.resetTimeScale()
    firstPaint=true
    confirmed=historyCache.get(key)||[]
    origin='Cached history'
    flush();drawTape();refresh();save()
  }
  cleanup=async clear=>{
    const token=clear?++epoch:epoch
    if(clear){tape=[];pending=[];tradeNote='Cleared · new observations only'}
    if(clear||!hours())await events(symbol,'clear')
    else{
      const saved=await events(symbol,'read',[],cutoff(),limit())
      if(signal.aborted||token!==epoch)return
      tape=merge(tape,saved,limit(),cutoff())
      if(tape.length)await events(symbol,'append',tape)
    }
    if(signal.aborted||token!==epoch)return
    trim();drawTape()
  }
  switchView()
  preload()
  if(hours())cleanup(false).catch(warn)
  // A one-second heartbeat can consistently miss the forming one-second bar.
  // Batch bursts while letting actual stream arrivals drive the chart.
  let paintTimer
  function queuePaint(){
    if(minutes>=0||paintTimer||signal.aborted)return
    paintTimer=setTimeout(()=>{
      paintTimer=null
      if(signal.aborted||minutes>=0||!pending.length)return
      flush();drawTape()
    },100)
  }
  signal.addEventListener('abort',()=>clearTimeout(paintTimer),{once:true})
  stop=monitor(symbol,({state,status,last,gap,timing})=>{
    offset=timing?.offset||0
    if(state.startsWith('Disconnected')||status==='Stale')paperFeed.offline?.(status)
    else paperFeed.bars?.({rows:confirmed,now:Date.now()+offset,symbol,minutes,status,venue:'Kraken',confirmed:!!timing&&origin==='Confirmed history'})
    const regime=classifyLive(confirmed,minutes,Date.now()+offset,status,origin==='Confirmed history')
    const detail=minutes<0?'Unknown · Seconds are partial trade observations. Choose a minute or longer.':
      regime.trend==='Unknown'?'Unknown · waiting for fresh, consecutive closed bars.':
      regime.labels.join(' · ')+' · closed through '+iso(end(confirmed.at(-1).t,minutes))
    const description='Kraken '+symbol+' '+label(minutes)+' · '+detail+' · Forming prices excluded · WAIT'
    if(condition.textContent!==description)publishRegime(description)
    flush()
    if(Date.now()-lastTrim>60000){trim();dirty=true}
    if(dirty||tape.length&&end(bucket(tape.at(-1).t,minutes),minutes)<=Date.now()+offset&&el('liveChart').querySelector('output').textContent.includes('forming'))drawTape()
    el('connection').textContent='Kraken spot · '+symbol+' · '+label(minutes)+' · '+state+' · '+status+' · WAIT'
    el('ticker').textContent=last?'$'+last.price.toLocaleString('en-US',{maximumFractionDigits:8})+' · '+status:'WAIT · '+state
    el('quote').textContent=el('connection').textContent+(last?
      '\n'+(last.snapshot?'Snapshot':'Stream')+' · exchange '+iso(last.t)+' · received '+iso(last.received):'')+
      (timing?'\nExchange minus device ≈ '+timing.offset+' ms · subscription round trip '+timing.roundTrip+' ms':'\nClock offset unavailable')+
      '\nOne-way network latency unknown.'+(gap?' Sequence gap possible. Only closed bars are reconciled.':'')
    const closed=confirmed.at(-1)?.t||0
    if(minutes>0&&state==='Connected'&&Date.now()>nextCheck&&end(end(closed,minutes),minutes)<=Date.now())refresh()
  },WebSocket,globalThis,(x,timing)=>{
    queuePaint()
    if(timing)paperFeed.trade?.({...x,symbol,venue:'Kraken'},Date.now()+timing.offset)
    else paperFeed.offline?.('Exchange clock unavailable')
  },()=>{refresh();if(minutes>0)preload()},trade=>pending.push(trade))
}
el('connect').onclick=connect
el('disconnect').onclick=()=>disconnect()
el('instrument').onchange=()=>disconnect()
el('frame').onchange=()=>switchView?switchView():save()
for(const id of ['retain','tapeLimit','follow'])el(id).onchange=()=>{
  remember(settings,{hours:hours(),limit:limit(),follow:el('follow').checked})
  if(id==='follow'){if(el('follow').checked)scale.scrollToPosition(2,false);return}
  if(cleanup)cleanup(false).catch(warn)
  for(const symbol of ['BTC/USD','ETH/USD'])events(symbol,hours()?'trim':'clear',[],cutoff(),limit()).catch(warn)
}
el('clearTape').onclick=async()=>{
  const symbol=el('instrument').value
  if(!symbol||!confirm('Clear retained trades for '+symbol+'? New arrivals will still be collected while connected.'))return
  try{if(cleanup)await cleanup(true);else await events(symbol,'clear');el('tapeInfo').textContent='Cleared '+symbol}catch(e){warn(e)}
}
if(hours())for(const symbol of ['BTC/USD','ETH/USD'])events(symbol,'trim',[],cutoff(),limit()).catch(warn)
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
