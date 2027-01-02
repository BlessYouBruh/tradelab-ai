import {products} from './futures.mjs'
import {catalog} from './online.mjs'
export const routes={
 massive:{...catalog.cme,provider:'Massive Basic',interval:'1min',history:'2 years advertised',schedule:'/futures/v1/schedules',contracts:'/futures/v1/contracts',quota:5,authorization:'Provider approval required',retention:'Disabled'},
 databento:{...catalog.cme,provider:'Databento GLBX.MDP3',interval:'ohlcv-1m',history:'Quote required',schedule:'CME dated sessions',contracts:'definition',authorization:'License and cost approval required',retention:'Disabled'},
 practice:{...catalog.practice,provider:'OANDA practice',interval:'M1',authorization:'Personal Windows grant',retention:'7-day grant'},
 demo:{...catalog.demo,provider:'Synthetic demo',authorization:'Local exercise'},
 canada:{...catalog.canada,provider:'Bank of Canada',authorization:'Opt in to reference data'}
}
const minute=60000
function requireValue(ok){if(!ok)throw Error('Invalid or unauthorized contract data')}
export function discover(root,date,rows){
 requireValue(Object.hasOwn(products,root)&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&new Date(date).toISOString().startsWith(date))
 const ids=new Set()
 return rows.filter(r=>r.product_code===root).map(r=>{
  requireValue(new RegExp('^'+root+'[HMUZ][0-9]{1,2}$').test(r.ticker)&&!ids.has(r.ticker))
  ids.add(r.ticker)
  for(const d of [r.first_trade_date,r.last_trade_date])requireValue(typeof d==='string'&&new Date(d).toISOString().slice(0,10)===d)
  requireValue(r.first_trade_date<=r.last_trade_date)
  return {id:r.ticker,root,first:r.first_trade_date,last:r.last_trade_date,kind:'individual'}
 }).filter(r=>r.first<=date&&date<=r.last).sort((a,b)=>a.last.localeCompare(b.last))
}
// Query descriptions only. No keys, HTTP calls, credit use or licensed persistence.
export function describe(provider,id,start,end){
 requireValue(['massive','databento'].includes(provider)&&/^(?:MNQ|NQ|MES|ES)[HMUZ]\d{1,2}$/.test(id)&&[start,end].every(t=>Number.isSafeInteger(t)&&t%minute===0&&t>=0)&&start<end)
 return provider==='massive'?{path:'/futures/v1/aggs/'+id,resolution:'1min',sort:'window_start.asc','window_start.gte':start+'000000','window_start.lt':end+'000000'}:
  {dataset:'GLBX.MDP3',schema:'ohlcv-1m',stype_in:'raw_symbol',symbols:[id],start:new Date(start).toISOString(),end:new Date(end).toISOString()}
}
export function pace(limit=5){
 const calls=[]
 let previous=-Infinity
 return now=>{
  requireValue(Number.isFinite(now)&&now>=previous)
  previous=now
  while(calls.length&&calls[0]<=now-60000)calls.shift()
  if(calls.length>=limit)return calls[0]+60000-now
  calls.push(now);return 0
 }
}
export function normalize(provider,id,row){
 const ns=provider==='massive'?row.window_start:row.ts_event
 requireValue((typeof ns==='string'||typeof ns==='bigint')&&/^\d{16,19}$/.test(String(ns))&&BigInt(ns)%60000000000n===0n)
 const t=Number(BigInt(ns)/1000000n)
 describe(provider,id,t,t+minute)
 requireValue((provider==='massive'?row.ticker:row.raw_symbol)===id&&!row.adjusted)
 // Databento input is decoded USD, never raw integer price units.
 const {open:o,high:h,low:l,close:c,volume:v}=row
 requireValue([o,h,l,c].every(x=>Number.isFinite(x)&&x>0&&Number.isSafeInteger(x*4))&&l<=Math.min(o,c)&&h>=Math.max(o,c)&&Number.isSafeInteger(v)&&v>=0)
 return {t,o,h,l,c,v,id,provider,kind:'individual',adjusted:false}
}
// One atomic commit per completed UTC slice. Only injected test transports are accepted.
export async function syncFixture({provider,id,start,end,scope,store,read,now,signal,gate,expected=[],expiresAt=Infinity}){
 // Only request missing minutes explicitly expected by the supplied session calendar.
 requireValue(Array.isArray(expected)&&expected.every(t=>Number.isSafeInteger(t)&&t%minute===0&&t>=start&&t<end))
 requireValue(/^[a-z0-9-]{1,50}$/.test(scope)&&read.fixture===true&&end<=now())
 describe(provider,id,start,end)
 const key=JSON.stringify(['v1',scope,provider,id,'1m',start])
 const old=await store.get(key)
 const expiry=Math.min(expiresAt,old?.expiresAt??Infinity)
 async function retained(){
  if(!(now()<expiry)){
   await store.delete(key)
   throw Error('Retention expired')
  }
 }
 await retained()
 const data=new Map()
 if(old){
  requireValue(old.key===key&&old.until<=end&&old.until>=start&&old.until%minute===0)
  for(const b of old.rows){
   requireValue(b.id===id&&b.provider===provider&&b.t>=start&&b.t<old.until&&!data.has(b.t)&&b.kind==='individual'&&b.adjusted===false)
   const normalized=normalize(provider,id,{ticker:id,raw_symbol:id,ts_event:b.t+'000000',window_start:b.t+'000000',open:b.o,high:b.h,low:b.l,close:b.c,volume:b.v})
   data.set(b.t,normalized)
  }
 }
 let corrections=old?.corrections||0
 const tail=Math.max(start,(old?.until??start)-2*minute)
 const repairs=[]
 for(const t of [...new Set(expected)].sort((a,b)=>a-b)){
  if(t>=tail||data.has(t))continue
  if(repairs.at(-1)?.end===t)repairs.at(-1).end+=minute
  else repairs.push({start:t,end:t+minute})
 }
 let until=old?.until??start
 for(const range of [...repairs,{start:tail,end}])for(let a=range.start;a<range.end;){
  const b=Math.min(a+1440*minute,range.end),seen=new Set(),times=new Set()
  let cursor=null
  do{
   await retained()
   signal?.throwIfAborted()
   if(provider==='massive'&&gate(now())>0)throw Error('Rate limited. Resume later.')
   const page=await read(describe(provider,id,a,b),cursor)
   if([401,403,429].includes(page.status))throw Error(page.status===429?'Rate limited':'Authorization required')
   requireValue(page.status===200&&Array.isArray(page.rows))
   for(const raw of page.rows){
    const bar=normalize(provider,id,raw)
    requireValue(bar.t>=a&&bar.t<b&&!times.has(bar.t))
    times.add(bar.t)
    if(data.has(bar.t)&&JSON.stringify(data.get(bar.t))!==JSON.stringify(bar))corrections++
    data.set(bar.t,bar)
   }
   cursor=page.cursor??null
   requireValue(cursor===null||typeof cursor==='string'&&/^[a-zA-Z0-9_-]{1,512}$/.test(cursor)&&!seen.has(cursor)&&seen.size<100)
   seen.add(cursor)
  }while(cursor!==null)
  signal?.throwIfAborted()
  await retained()
  until=Math.max(until,b)
  await store.set(key,{key,until,rows:[...data.values()].sort((x,y)=>x.t-y.t),corrections,...(Number.isFinite(expiry)?{expiresAt:expiry}:{})})
  a=b
 }
 const rows=[...data.values()].sort((x,y)=>x.t-y.t)
 return {rows,corrections,unresolved:[...new Set(expected)].filter(t=>!data.has(t)),gaps:rows.filter((x,i)=>i&&x.t-rows[i-1].t>minute).length}
}
