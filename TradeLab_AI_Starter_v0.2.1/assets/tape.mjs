import {bucket,end,duration} from './frames.mjs'
export const scope=symbol=>'Kraken|spot|'+symbol
export function merge(tape,incoming,limit,cutoff){
  const byId=new Map()
  for(const batch of [tape,incoming])for(const x of batch){
    if(Number.isSafeInteger(x.id)&&Number.isSafeInteger(x.t)&&x.t>=cutoff&&x.price>0&&Number.isFinite(x.price)&&x.quantity>0&&Number.isFinite(x.quantity)&&!byId.has(x.id))byId.set(x.id,x)
  }
  return Array.from(byId.values()).sort((a,b)=>a.t-b.t||a.id-b.id).slice(-limit)
}
// Only classify empty intervals bracketed by consecutive exchange sequence numbers.
export function reconstruct(tape,m,now,limit=1200){
  let prior,bar,empty=0,unseen=0,breaks=0
  const bars=[]
  for(const trade of tape){
    const t=bucket(trade.t,m)
    if(prior&&trade.id!==prior.id+1)breaks++
    if(!bar||bar.t!==t){
      if(bar&&m<0){
        const n=(t-bar.t)/duration(m)-1
        if(trade.id===prior.id+1)empty+=n
        else unseen+=n
      }
      bar={t,o:trade.price,h:trade.price,l:trade.price,c:trade.price,v:trade.quantity,partial:end(t,m)>now?true:'observed'}
      bars.push(bar)
    }else{
      bar.c=trade.price;bar.h=Math.max(bar.h,trade.price);bar.l=Math.min(bar.l,trade.price);bar.v+=trade.quantity
    }
    prior=trade
  }
  return {bars:bars.slice(-limit),empty,unseen,breaks}
}
let connection
function database(){
  return connection??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('tradelab.tape',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('events',{keyPath:['scope','id']}).createIndex('time',['scope','t'])
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
}
export async function events(symbol,mode,rows=[],cutoff=0,limit=20000){
  const db=await database(),key=scope(symbol)
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('events',mode==='read'?'readonly':'readwrite')
    const store=tx.objectStore('events'),out=[]
    tx.onabort=()=>reject(tx.error)
    tx.oncomplete=()=>resolve(out.reverse())
    const bounds=(a,b)=>IDBKeyRange.bound([key,a],[key,b])
    if(mode==='clear'){store.delete(bounds(0,Number.MAX_SAFE_INTEGER));return}
    for(const r of rows)store.put({...r,scope:key})
    if(mode==='append')return
    const cursor=store.index('time').openCursor(bounds(0,Number.MAX_SAFE_INTEGER),'prev')
    let count=0
    cursor.onsuccess=()=>{
      const c=cursor.result
      if(!c)return
      if(++count>limit||c.value.t<cutoff){
        if(mode==='read')return
        c.delete()
      }else if(mode==='read')out.push(c.value)
      c.continue()
    }
  })
}
