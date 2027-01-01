import {requireAccess} from './policy.mjs'
import {cached,key,history} from './market.mjs'
const day=86400000
let connection
function database(){
  return connection??=new Promise((resolve,reject)=>{
    const request=indexedDB.open('tradelab.market',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('bars',{keyPath:['dataset','t']})
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>resolve(request.result)
  })
}
async function transaction(mode,action){
  const db=await database()
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('bars',mode)
    tx.onabort=()=>reject(tx.error||Error('Storage transaction interrupted'))
    const req=action(tx.objectStore('bars'))
    tx.oncomplete=()=>resolve(req?.result)
  })
}
export function dataset({venue,symbol,minutes}){
  key(symbol,minutes)
  if(!['Kraken','Bitstamp'].includes(venue)||venue==='Bitstamp'&&minutes===10080)throw Error('Unsupported market')
  return [venue,symbol,minutes].join('|')
}
function range(config,from=0,to=Number.MAX_SAFE_INTEGER){
  const id=dataset(config)
  return IDBKeyRange.bound([id,from],[id,to])
}
export function validate(rows,step){
  let prior=-1
  for(const {t,o,h,l,c,v} of rows){
    if(!Number.isSafeInteger(t)||t<=0||t%step||t+step>Date.now()||![o,h,l,c,v].every(Number.isFinite)||
        l<=0||h<Math.max(o,c)||l>Math.min(o,c)||v<0)throw Error('Invalid or incomplete candle')
    if(t<=prior)throw Error('Duplicate or unordered candle')
    prior=t
  }
  return rows
}
function checksum({dataset,t,o,h,l,c,v,at}){
  let n=2166136261
  for(const ch of [dataset,t,o,h,l,c,v,at].join(':'))n=Math.imul(n^ch.charCodeAt(0),16777619)
  return n
}
export async function read(config,from,to){
  const rows=await transaction('readonly',store=>store.getAll(range(config,from,to)))
  if(rows.some(row=>row.check!==checksum(row)))throw Error('Cache damaged. Delete this dataset and synchronize again.')
  return validate(rows,config.minutes*60000)
}
async function write(config,bars,at=Date.now()){
  const id=dataset(config)
  validate(bars,config.minutes*60000)
  await transaction('readwrite',store=>{
    for(const {t,o,h,l,c,v} of bars){
      const row={dataset:id,t,o,h,l,c,v,at}
      store.put({...row,check:checksum(row)})
    }
  })
}
export async function remove(config){
  await transaction('readwrite',store=>store.delete(range(config)))
  if(config.venue==='Kraken')localStorage.removeItem(key(config.symbol,config.minutes))
}
export async function migrate(){
  for(const symbol of ['BTC/USD','ETH/USD'])for(const minutes of [60,240,1440]){
    const name=key(symbol,minutes)
    if(!localStorage.getItem(name))continue
    try{
      const {bars,at}=cached(localStorage,symbol,minutes)
      const config={venue:'Kraken',symbol,minutes}
      const existing=new Set((await read(config)).map(b=>b.t))
      await write(config,bars.filter(b=>!existing.has(b.t)),at)
      await read(config)
      localStorage.removeItem(name)
    }catch{ /* Leave incompatible or unwritable snapshots untouched. */ }
  }
}
export function windows(rows,start,end,step){
  const pages=[]
  let cursor=start
  for(const {t} of [...rows,{t:end+step}]){
    while(cursor<t){
      const last=Math.min(t-step,cursor+999*step)
      pages.push([cursor,last])
      cursor=last+step
    }
    cursor=t+step
  }
  return pages
}
function delay(ms,signal){
  return new Promise((resolve,reject)=>{
    const abort=()=>{clearTimeout(timer);reject(signal.reason)}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve()},ms)
    signal.addEventListener('abort',abort,{once:true})
  })
}
let next=0
export function providerError(status){
  return status===403?'Bitstamp denied this request (403). Check access in your region. Saved candles are unchanged.':'Bitstamp HTTP '+status
}
async function bitstamp(config,start,end,signal,progress){
  const step=config.minutes*60000,count=1+(end-start)/step
  const url='https://www.bitstamp.net/api/v2/ohlc/'+config.symbol.replace('/','').toLowerCase()+
    '/?step='+step/1000+'&limit='+count+'&start='+start/1000+'&end='+((end+step)/1000-1)+'&exclude_current_candle=true'
  for(let attempt=1;attempt<=3;attempt++){
    signal.throwIfAborted()
    if(next>Date.now())await delay(next-Date.now(),signal)
    signal.throwIfAborted()
    next=Date.now()+1200
    progress(attempt)
    let response
    try{
      response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(20000)]),redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
    }catch{signal.throwIfAborted()}
    if(response?.ok){
      const {data}=await response.json()
      if(data?.pair!==config.symbol||!Array.isArray(data.ohlc))throw Error('Unexpected Bitstamp response')
      const bars=data.ohlc.map(x=>({t:Number(x.timestamp)*1000,o:+x.open,h:+x.high,l:+x.low,c:+x.close,v:x.volume==null||x.volume===''?NaN:+x.volume}))
      if(bars.some(b=>b.t<start||b.t>end))throw Error('Unexpected provider date range')
      return validate(bars,step)
    }
    if(response&&response.status<500&&response.status!==429)throw Error(providerError(response.status))
    const retry=response?.headers.get('Retry-After')
    const wait=Math.max(2000*2**attempt,Number(retry)*1000||Date.parse(retry)-Date.now()||0)
    next=Date.now()+wait
    if(wait>30000||attempt===3)throw Error('Bitstamp did not return usable data. Network, browser or provider restrictions may apply. Retry later or choose another venue explicitly.')
  }
}
export async function sync(config,start,end,signal,progress){
  requireAccess()
  const step=config.minutes*60000
  if(config.venue==='Bitstamp'){
    const pages=windows(await read(config,start,end),start,end,step)
    for(const [i,[from,to]] of pages.entries()){
      const bars=await bitstamp(config,from,to,signal,n=>progress('Bitstamp · page '+(i+1)+' / '+pages.length+' · attempt '+n))
      signal.throwIfAborted()
      await write(config,bars)
    }
  }else{
    const existing=await read(config)
    const last=existing.at(-1)?.t
    const missing=existing.some((b,i)=>i&&b.t-existing[i-1].t!==step)
    const since=missing||existing.length<720&&start&&start<existing[0]?.t?undefined:last
    if(!since||since+2*step<=Date.now()){
      const result=await history(config.symbol,config.minutes,signal,n=>progress('Kraken · attempt '+n),fetch,undefined,since)
      signal.throwIfAborted()
      await write(config,result.bars,result.at)
    }
  }
  return read(config,start,end)
}
export function bounds(config,from,to){
  const step=config.minutes*60000
  const latest=Math.floor(Date.now()/step)*step-step
  const first=from?Math.ceil(Date.parse(from)/step)*step:config.venue==='Bitstamp'?latest-Math.min(1825*day,49999*step):undefined
  const last=to?Math.min(latest,Math.floor((Date.parse(to)+day-1)/step)*step):latest
  if(first!==undefined&&(first>last||first<=0||(last-first)/step>=500000))throw Error('Choose a valid closed range up to 500,000 candles.')
  return [first,last]
}
