import {bucket,roll,label} from './frames.mjs'
import {products} from './futures.mjs'
export const aliases={NAS100:'NAS100_USD',US500:'SPX500_USD'}
export const universe=[...Object.keys(products),...Object.keys(aliases)]
export const catalog={
 cme:{kind:'individual',calendar:'CME Globex',history:false,stream:false,execution:false,permission:'Licensed dated contracts required'},
 practice:{kind:'CFD',calendar:'Provider sessions',history:'M1 midpoint',stream:'sampled bid / ask',execution:false,permission:'Windows · personal authorization required'},
 adjusted:{kind:'continuous adjusted',calendar:'Provider sample',history:'private preview',stream:false,execution:false},
 canada:{kind:'reference',history:'business dates',stream:false,execution:false},
 demo:{kind:'synthetic',history:'fixture',stream:false,execution:false}
}
export function source(root){
 if(!universe.includes(root))throw Error('Unknown market')
 const proxy=Object.hasOwn(aliases,root)
 return {...(proxy?catalog.practice:catalog.cme),root,symbol:proxy?aliases[root]:root,id:proxy?'practice/CFD/'+aliases[root]+'/mid':'CME/outright/'+root+'/unassigned'}
}
export function status(book,time){
 if(book.block)return book.block
 if(book.suspended)return 'NOT TRADEABLE · Check provider hours'
 if(!book.last)return book.minutes.size?'HISTORICAL · Awaiting quote':'CONNECTING · Checking account access'
 if(!Number.isFinite(time)||book.last.arrived>time||book.last.t>time||time-book.last.arrived>15000||time-book.last.t>30000)return 'STALE · Check connection or demo delay'
 return 'PRACTICE · Sampled CFD quotes · delay unverified'
}
export const scales=[-1,-5,-15,-30,1,2,3,5,10,15,30,60,120,240]
export function openBook(symbol){
 if(!Object.values(aliases).includes(symbol))throw Error('Unsupported practice market')
 return {symbol,minutes:new Map(),seconds:new Map(),last:null,changes:0,block:'',suspended:false}
}
export function accept(book,event,now=Date.now()){
 if(event.symbol!==book.symbol)return false
 if(event.kind==='history'){
  const pending=[]
  let prior=-1
  for(const [t,o,h,l,c,v] of event.rows){
   if(![t,o,h,l,c,v].every(Number.isFinite)||t<=prior||t%60000||t+60000>now||l<=0||l>Math.min(o,c)||h<Math.max(o,c)||!Number.isInteger(v)||v<0)throw Error('Invalid history')
   prior=t;pending.push({t,o,h,l,c,v})
  }
  book.revision=(book.revision||0)+1;book.cached=null;for(const b of pending){
   const old=book.minutes.get(b.t)
   if(old&&['o','h','l','c','v'].some(k=>old[k]!==b[k]))book.changes++
   book.minutes.set(b.t,b)
  }
  if(book.minutes.size>15000)book.minutes=new Map([...book.minutes].sort(([a],[b])=>a-b).slice(-15000))
  return true
 }
 if(event.kind==='suspended'){book.suspended=true;return true}
 const {t,bid,ask}=event
 if(event.kind!=='quote'||![t,bid,ask].every(Number.isFinite)||bid<=0||ask<bid||t>now+30000||book.last&&t<=book.last.t)return false
 book.last={t,bid,ask,arrived:now};book.block='';book.suspended=false
 const price=(bid+ask)/2,key=bucket(t,-1),old=book.seconds.get(key)
 book.seconds.set(key,{t:key,o:old?.o??price,h:Math.max(old?.h??price,price),l:Math.min(old?.l??price,price),c:price,v:(old?.v||0)+1,partial:'observed'})
 if(book.seconds.size>7200)book.seconds.delete(book.seconds.keys().next().value)
 return true
}
export function viewBars(book,m){
 if(!scales.includes(m)&&!(Number.isInteger(m)&&m>0&&m<=240&&60%m===0))throw Error('Unsupported timeframe')
 const samples=[...book.seconds.values()]
 if(m>0&&book.cached?.frame!==m)book.cached={frame:m,rows:roll([...book.minutes.values()].sort((a,b)=>a.t-b.t),1,m)}
 const confirmed=m<0?[]:book.cached.rows
 const out=[]
 for(const b of samples){
  const t=bucket(b.t,m)
  if(m>0&&(t!==bucket(book.last.t,m)||confirmed.at(-1)?.t>=t))continue
  const last=out.at(-1)
  if(last?.t===t){last.h=Math.max(last.h,b.h);last.l=Math.min(last.l,b.l);last.c=b.c;last.v+=b.v}
  else out.push({...b,t})
 }
 return confirmed.concat(out)
}
export {label}


export function conditions(book,now){
 if(!status(book,now).startsWith('PRACTICE')||book.last.t>now||book.last.arrived>now)return 'WAIT · No fresh practice observation.'
 const end=Math.floor(now/60000)*60000
 if(book.context?.end===end&&book.context.cached===book.cached&&book.context.revision===book.revision)return book.context.text
 const bars=Array.from({length:21},(_,i)=>book.minutes.get(end-(21-i)*60000))
 if(bars.some(x=>!x))return 'WAIT · Need 21 consecutive confirmed minutes through the last close.'
 const last=bars[20],prior=bars.slice(0,-1),delta=last.c-bars[0].c
 const path=prior.reduce((s,b,i)=>s+Math.abs(bars[i+1].c-b.c),0)
 const strength=path?Math.abs(delta)/path:0
 const volatility=bars.slice(1).reduce((s,b)=>s+b.h-b.l,0)/20
 const breakout=last.c>Math.max(...prior.map(b=>b.h))?'above prior highs':last.c<Math.min(...prior.map(b=>b.l))?'below prior lows':'inside prior range'
 const text='CFD only · '+(delta>0?'Rising':delta<0?'Falling':'Flat')+' over 20 min · '+(strength>=0.6?'Directional':'Mixed')+' (net move / path '+strength.toFixed(2)+') · Mean minute range '+volatility.toFixed(2)+' · 5 min change '+(last.c-bars[15].c).toFixed(2)+' · '+breakout+'. WAIT · No verified futures signal or account clearance.'
 book.context={text,end,cached:book.cached,revision:book.revision}
 return text
}
