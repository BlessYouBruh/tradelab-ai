import {requireAccess} from './policy.mjs'
// Public Kraken spot adapters. UTC milliseconds inside the application.
const pairs = {'BTC/USD':'XXBTZUSD','ETH/USD':'XETHZUSD'}
export function key(symbol, minutes) {
  if (!Object.hasOwn(pairs,symbol) || ![1,3,5,15,30,60,120,240,1440,10080].includes(minutes)) throw Error('Choose a supported market and interval.')
  return 'tradelab.ohlc.v1.'+symbol+'.'+minutes
}
const numeric = x => (typeof x==='number'||typeof x==='string' && x.trim()) ? Number(x) : NaN
export function normalize(payload,symbol,minutes,now=Date.now()){
  key(symbol,minutes)
  const rows=payload?.result?.[pairs[symbol]], step=minutes*60000
  if(!Array.isArray(rows)||rows.length<2||!Array.isArray(payload.error)||payload.error.length)
    throw Error('Missing or rejected Kraken history.')
  const bars=rows.map(row=>{
    if(!Array.isArray(row)||row.length!==8) throw Error('Invalid candle format.')
    const [seconds,o,h,l,c,,v]=row.map(numeric), t=seconds*1000
    if(!Number.isSafeInteger(t)||t<=0||t>now||t%step||![o,h,l,c,v].every(Number.isFinite)||
      l<=0||l>Math.min(o,c)||h<Math.max(o,c)||v<0) throw Error('Invalid candle or UTC timestamp.')
    return {t,o,h,l,c,v}
  })
  let missing=0
  for(let i=1;i<bars.length;i++){
    const delta=bars[i].t-bars[i-1].t
    if(delta<=0) throw Error('Duplicate or unordered timestamp.')
    missing+=delta/step-1
  }
  bars.pop() // REST always includes an uncommitted final candle
  return {bars,missing}
}
export function cached(storage,symbol,minutes){
  const record=JSON.parse(storage.getItem(key(symbol,minutes)))
  if(!record||!Number.isSafeInteger(record.at)||record.at>Date.now()) throw Error('No valid saved snapshot for this selection.')
  return {...normalize(record.payload,symbol,minutes,record.at),at:record.at}
}
let nextRequest=0
export async function history(symbol,minutes,signal,progress,request=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),since){
  requireAccess()
  key(symbol,minutes)
  for(let i=0;i<3;i++){
    progress(i+1)
    while(nextRequest>Date.now()){
      signal.throwIfAborted()
      await sleep(Math.min(500,nextRequest-Date.now()))
    }
    signal.throwIfAborted()
    nextRequest=Date.now()+1100
    let response,payload
    try{
      response=await request('https://api.kraken.com/0/public/OHLC?pair='+pairs[symbol] + '&interval='+minutes+(since?'&since='+since/1000:''),
        {signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'})
      if(response.ok) payload=await response.json()
    }catch(e){signal.throwIfAborted()}
    const limited=response?.status===429||/rate limit|throttled/i.test(payload?.error?.join(' '))
    if(payload&&!limited&&!/unavailable|busy/i.test(payload.error?.join(' '))){
      const at=Date.now()
      return {...normalize(payload,symbol,minutes,at),at,payload}
    }
    if(response&&!response.ok&&!limited&&response.status<500) throw Error('Kraken HTTP '+response.status)
    const retry=response?.headers?.get('Retry-After')
    const wait=Math.max(2000*2**i,limited?5000:0,Number(retry)*1000||Date.parse(retry)-Date.now()||0)
    nextRequest=Math.max(nextRequest,Date.now()+wait)
    if(i===2||wait>30000) throw Error(limited?'Rate limited. Try later.':'Network or provider unavailable.')
  }
}
export function freshness(state,t,now){
  if(state!=='Connected') return state
  if(!t) return 'Waiting for trade'
  const age=now-t
  return age< -1000||age>30000?'Stale':age>5000?'Delayed':'Live'
}
export function monitor(symbol,render,Socket=WebSocket,clock=globalThis,onTrade=()=>{},recover=()=>{},collect=()=>{}){
  requireAccess()
  key(symbol,60)
  let socket,timer,stopped=false,last,beat,attempt=0,state,gap=false,subscribed=false
  let timing,sent
  function paint(){
    render({state,status:state==="Connected"&&last?.snapshot?"Snapshot · awaiting update":freshness(state,last?.t,Date.now()+(timing?.offset||0)),last,gap,timing})
  }
  function retry(){
    if(stopped||timer) return
    const old=socket
    socket=null
    last=undefined
    old?.close()
    state='Disconnected · retrying'
    gap=true
    timer=clock.setTimeout(connect,Math.min(60000,5000*2**attempt++))
    paint()
  }
  function connect(){
    timer=null
    timing=undefined
    subscribed=false
    state='Connecting'
    beat=Date.now()
    paint()
    try{
      const ws=socket=new Socket('wss://ws.kraken.com/v2')
      ws.onopen=()=>{if(ws!==socket)return;sent=Date.now();ws.send(JSON.stringify({method:'subscribe',params:{channel:'trade',symbol:[symbol],snapshot:true}}))}
      ws.onclose=ws.onerror=()=>{if(ws===socket)retry()}
      ws.onmessage=event=>{
        if(ws!==socket)return
        let m
        try{m=JSON.parse(event.data)}catch{return}
        if(m?.success===false||m?.channel==='status'&&m.data?.[0]?.system!=='online')return retry()
        if(m?.method==='subscribe'&&m.success&&m.result?.channel==='trade'){
          subscribed=true
          timing=sampleClock(sent,Date.now(),m.time_in,m.time_out)
          recover()
        }
        if(!subscribed||!m?.channel)return
        beat=Date.now()
        state='Connected'
        if(m?.channel==='trade'&&['snapshot','update'].includes(m.type)&&Array.isArray(m.data)){
          for(const x of m.data){
            const t=Date.parse(x?.timestamp), id=x?.trade_id
            if(x?.symbol!==symbol||!Number.isSafeInteger(id)||!Number.isFinite(t)||t>beat+(timing?.offset||0)+1000||
              !Number.isFinite(x.price)||x.price<=0)continue
            collect({id,t,quantity:x.qty,price:x.price})
            if(last&&id<=last.id)continue
            if(last&&id>last.id+1){gap=true;recover()}
            last={id,t,price:x.price,received:beat,quantity:x.qty,snapshot:m.type==='snapshot'}
            if(!last.snapshot){attempt=0;onTrade(last,timing)}
          }
        }
      }
    }catch{retry()}
  }
  connect()
  const tick=clock.setInterval(()=>{if(socket&&Date.now()-beat>12000)retry();else paint()},1000)
  return ()=>{
    stopped=true
    clock.clearInterval(tick)
    clock.clearTimeout(timer)
    const old=socket
    socket=null
    old?.close()
  }
}
export function sampleClock(sent,received,input,output){
  const a=Date.parse(input),b=Date.parse(output)
  const roundTrip=received-sent
  if(![a,b,roundTrip].every(Number.isFinite)||b<a||roundTrip<0||roundTrip>10000||b-a>roundTrip+2)return
  return {roundTrip,offset:Math.round(((a-sent)+(b-received))/2)}
}
export function aggregate(bar,trade,step,start){
  const {price,quantity}=trade
  const t=start??Math.floor(trade.t/step)*step
  if(!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(price)||price<=0||!Number.isFinite(t)||bar&&t<bar.t)return bar
  if(!bar||bar.t!==t)return {t,o:price,h:price,l:price,c:price,v:quantity}
  return {...bar,h:Math.max(bar.h,price),l:Math.min(bar.l,price),c:price,v:bar.v+quantity}
}
