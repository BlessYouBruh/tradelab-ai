import {scanner,registry,version} from './patterns.mjs'
import {roll} from './frames.mjs'
import {assess,features} from './benchmark18.mjs'
export const intervals=[1,2,3,5,10]
const eligible=e=>e.side&&['break','retest','confirmed','failed','bounce'].includes(e.state)
export function consensus(events){
 if(events.some(e=>e.state==='ambiguous'))return 'conflict'
 const sides=new Set(events.filter(eligible).map(e=>e.side))
 return sides.size>1?'conflict':([...sides][0]||0)
}
export function scan(rows,minutes,meta){
 if(!intervals.includes(minutes))throw Error('Pattern warmup needs 14 aligned bars')
 const push=scanner({source:meta.source||'FirstRate',contract:meta.key,revision:meta.digest,minutes,start:rows[0].t})
 return roll(rows,1,minutes).map(b=>({...push(b),b,at:(b.t-rows[0].t)/60000+minutes}))
}
export function gate(rows,m,pattern){
 if(!pattern)return ()=>true
 const [v,id,context]=pattern.split('/')
 if(v!==version||!['any','break','retest','failed',...registry.map(e=>e.id)].includes(id)||!['match','trend','fade'].includes(context))throw Error('Unknown pattern condition')
 const frames=scan(rows,m,{key:'local',source:'study'}),allowed=new Map()
 for(const {at,events,ctx,b} of frames){
  if(!ctx)continue
  const side=consensus(events.filter(e=>id==='any'||e.id===id||e.state===id))
  if(![1,-1].includes(side))continue
  const k=5*Math.floor(at/5)
  if(context==='trend'&&!(k>=10&&side===ctx.trend&&side*(b.c-ctx.vwap)>0&&side*(rows[k-1].c-rows[k-6].c)>0))continue
  if(context==='fade'&&!(side*ctx.z< -1))continue
  allowed.set(at,side)
 }
 return (at,s)=>allowed.get(at)===s
}
export function studyPatterns(days,split,meta,point,cost){
 const counts={},samples=[],byFrame={},first={}
 for(const day of days){
  for(const m of intervals){
   const frames=scan(day,m,meta),stats=byFrame[m]??={ready:0,warmup:0,conflicts:0,events:0}
   for(const x of frames){
    stats[x.ready?'ready':'warmup']++
    if(consensus(x.events)==='conflict')stats.conflicts++
    for(const e of x.events){
     stats.events++
     const o=counts[e.id]??={}
     o[e.state]=(o[e.state]||0)+1
     first[e.id]??={day:samples.length,m,at:x.at}
    }
   }
   if(m===1){
    const bars=frames.slice(25,30),ctx=bars.at(-1).ctx
    const pattern=consensus(bars.flatMap(b=>b.events)),indicator=features(day).state
    const regime=Math.sign(day[29].c-ctx.vwap)*ctx.trend
    samples.push({pattern,indicator,combined:[indicator,pattern].join('/'),context:[indicator,pattern,regime].join('/')})
   }
  }
 }
 const comparisons=[]
 if(split>=20&&days.length-split>=5)for(const minutes of [5,15,30]){
  const rows=samples.map((x,i)=>({...x,y:+(days[i][29+minutes].c>days[i][29].c),bars:days[i].slice(30,30+minutes)}))
  for(const model of ['constant','pattern','indicator','combined','context']){
   const evaluate=(from,to,rolling)=>{
    const results=rows.slice(from,to).map((x,i)=>{
     const train=rows.slice(0,from+(rolling?i:0)),wins=a=>a.reduce((s,z)=>s+z.y,0)
     const base=(wins(train)+1)/(train.length+2),peers=train.filter(z=>z[model]===x[model])
     const p=model==='constant'?base:(wins(peers)+8*base)/(peers.length+8),pred=p>.5,side=pred?1:-1
     const pnl=c=>(c-x.bars[0].o)*side*point-cost
     const moves=x.bars.flatMap(b=>[pnl(b.l),pnl(b.h)])
     return {y:x.y,p,base,pred,net:pnl(x.bars.at(-1).c),adverse:Math.min(...moves),favorable:Math.max(...moves)}
    })
    const r=assess(results)
    return {...r,stress:r.net-cost,logLoss:-results.reduce((s,z)=>s+Math.log(z.y?z.p:1-z.p),0)/r.n}
   }
   comparisons.push({minutes,model,...evaluate(split,rows.length,false),walk:split>20?evaluate(20,split,true).brier:null})
  }
 }
 return {version,counts,byFrame,first,comparisons}
}
