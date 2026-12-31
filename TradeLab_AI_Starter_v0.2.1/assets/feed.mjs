import {history,cached,key,monitor} from './market.mjs'
const el=id=>document.getElementById(id)
const iso=t=>new Date(t).toISOString()
let controller,stop
function reset(){
  fileVersion++
  el("forget").textContent="Delete snapshot"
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
  el('candles').hidden=true
  busy(false)
}
function busy(value){
  for(const id of ['download','restore','demo','csv'])el(id).disabled=value
  el('cancel').hidden=!value
}
function chart(bars){
  const canvas=el('candles')
  canvas.hidden=false
  const ctx=canvas.getContext('2d'), tail=bars.slice(-48)
  const lo=Math.min(...tail.map(b=>b.l)), hi=Math.max(...tail.map(b=>b.h))
  const y=p=>15+170*(hi-p)/(hi-lo||1)
  ctx.clearRect(0,0,800,200)
  tail.forEach(({o,h,l,c},i)=>{
    ctx.fillStyle=c>=o?'#52d8ac':'#fa7984'
    ctx.fillRect(10+i*14,y(h),2,Math.max(1,y(l)-y(h)))
    ctx.fillRect(6+i*14,y(Math.max(o,c)),10,Math.max(2,Math.abs(y(o)-y(c))))
  })
  ctx.font='16px system-ui'
  ctx.fillStyle='#cedbec'
  ctx.fillText(String(hi),686,20)
  ctx.fillText(String(lo),686,190)
}
async function acquire(local){
  reset()
  const symbol=el('pair').value, minutes=Number(el('interval').value)
  const signal=(controller=new AbortController()).signal
  busy(true)
  try{
    const result=local?cached(localStorage,symbol,minutes):await history(symbol,minutes,signal,
      attempt=>el('status').textContent='Requesting recent Kraken candles · attempt '+attempt+' of 3…')
    signal.throwIfAborted()
    const {bars,missing,at,payload}=result
    let source=local?'Local snapshot':'Downloaded'
    if(!local){
      try{localStorage.setItem(key(symbol,minutes),JSON.stringify({at,payload}))}
      catch{source+=' · storage unavailable'}
    }
    const report=`Historical · Kraken spot · ${symbol} · ${minutes} min · ${source} ${iso(at)}
${bars.length} closed candles · UTC opens ${iso(bars[0].t)} — ${iso(bars.at(-1).t)}
${missing} missing · 0 duplicates · 0 invalid · forming bar excluded`
    chart(bars)
    if(missing||bars.length<300)throw Error(report+' · Incomplete sample. Testing disabled.')
    load(bars,false)
    el('status').textContent=report
  }catch(e){
    if(!signal.aborted)el('status').textContent='Unable to load for testing. '+e.message
  }finally{if(!signal.aborted)busy(false)}
}
el('download').onclick=()=>acquire(false)
el('restore').onclick=()=>acquire(true)
el('pair').onchange=el('interval').onchange=reset
el('cancel').onclick=()=>{reset();el('status').textContent='Cancelled.'}
el('forget').onclick=()=>{
  try{
    localStorage.removeItem(key(el('pair').value,+el('interval').value))
    reset()
    el('status').textContent='Selected snapshot removed.'
  }catch(e){el('forget').textContent='Choose a market first'}
}
el('demo').addEventListener('click',reset,true)
el('csv').addEventListener('change',reset,true)
function disconnect(){
  stop?.()
  stop=null
  el('connection').textContent='Kraken spot · Disconnected · WAIT'
  el('quote').textContent='WAIT — no active stream.'
  el('connect').disabled=false
  el('disconnect').disabled=true
}
el('connect').onclick=()=>{
  disconnect()
  const symbol=el('instrument').value
  if(!symbol){el('quote').textContent='Choose a demonstration market first.';return}
  el('connect').disabled=true
  el('disconnect').disabled=false
  stop=monitor(symbol,({state,status,last,gap})=>{
    el('connection').textContent=`Kraken spot · ${symbol} · ${state} · ${status} · WAIT`
    el('quote').textContent=el('connection').textContent+(last?
      `\nLast trade ${last.price} · ${iso(last.t)}\n${last.snapshot?'Snapshot':'Stream'} · ${last.latency<0?'Clock skew · latency unavailable':last.latency+' ms apparent age at receipt (device clock)'}`:'')+
      (gap?'\nPossible gap. Reconnect requests recent trades only.':'')
  })
}
el('instrument').onchange=el('disconnect').onclick=disconnect
window.addEventListener('pagehide',disconnect)
window.addEventListener('offline',disconnect)
disconnect()
