import {account} from './challenge.mjs'
import {scenario,blocks} from './limits.mjs'
import {evidence,walk} from './evidence.mjs'
import {classify} from './regimes.mjs'
import {simulate,validate} from './simulator.mjs'
import {compile,series} from './rules.mjs'
import {roll,end,missing,frames,bucket} from './frames.mjs'
export function planned({price,initial,target,dir}){
  const r=(target-price)/(price-initial)
  return [price,initial,target,r].every(Number.isFinite)&&[1,-1].includes(dir)&&dir*(price-initial)>0&&r>0?r:null
}
export function targetNet(x,p,demo){
  if(planned(x)==null||!(x.risk>0&&Number.isFinite(x.risk)))return null
  const exit=demo?x.target-.25*x.dir:x.target*(1-x.dir*(p.spread/2+p.slip)/100)
  const fees=x.fee+(demo?x.qty:exit*x.units*p.fee/100)
  const r=((exit-x.price)*x.dir*x.units-fees)/x.risk
  return Number.isFinite(r)?r:null
}
export function model(p,r,c){
  if(![p,r,c].every(Number.isFinite)||p<0||p>1||r<=0||c<0)throw Error('Check probability, reward and costs')
  return {ev:p*r-(1-p)-c,be:(1+c)/(1+r),required:p?(1-p+c)/p:null}
}
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null
function outcomes(a){
  const wins=a.filter(x=>x>0),losses=a.filter(x=>x<0).map(x=>-x)
  return {w:mean(wins),l:mean(losses),win:a.length?wins.length/a.length:null,loss:a.length?losses.length/a.length:null,flat:a.length?(a.length-wins.length-losses.length)/a.length:null,ev:mean(a)}
}
export function metrics(trades){
  const n=trades.length
  if(trades.some(t=>![t.pnl,t.cost,t.pnl+t.cost].every(Number.isFinite)||t.cost<0))throw Error('Invalid trade economics')
  const gross=outcomes(trades.map(t=>t.pnl+t.cost)),net=outcomes(trades.map(t=>t.pnl))
  const cost=mean(trades.map(t=>t.cost))
  const {w,l,flat}=gross
  const be=w&&l?((1-flat)*l+cost)/(w+l):null
  const risk=trades.every(t=>Number.isFinite(t.risk)&&t.risk>0)
  const r=key=>risk?mean(trades.map(t=>(t.pnl+(key?t.cost:0))/t.risk)):null
  // Descriptive non-overlapping block means. No iid trade assumption.
  const blocks=[]
  for(let i=0;i+5<=n;i+=5)blocks.push(mean(trades.slice(i,i+5).map(t=>t.pnl)))
  const avg=mean(blocks),se=blocks.length>=5?Math.sqrt(mean(blocks.map(x=>(x-avg)**2))/(blocks.length-1)):null
  return {n,gross,net,cost,grossR:r(true),netR:r(false),be,margin:be==null?null:gross.win-be,rr:w&&l?w/l:null,band:se==null?null:[avg-2*se,avg+2*se]}
}
export const intervals=[...frames,2,10].sort((a,b)=>(a<0?-a/60:a)-(b<0?-b/60:b))
export const eligible=(base,m)=>intervals.includes(m)&&base>=1&&m>=base&&(m===43200?base===m||1440%base===0:m%base===0)
export function prepare(rows,base,m,cutoff){
  if(!eligible(base,m))throw Error('Unavailable resolution')
  const prefix=rows.filter(x=>end(x.t,base)<=cutoff)
  if(prefix.some(x=>![x.t,x.o,x.h,x.l,x.c,x.v].every(Number.isFinite)||x.l<=0||x.h<Math.max(x.o,x.c)||x.l>Math.min(x.o,x.c)||x.v<0||x.partial||bucket(x.t,base)!==x.t)||missing(prefix,base))throw Error('Incomplete or irregular history')
  return roll(prefix,base,m)
}
export function grid(p,list,ratios,budget){
  if(!Array.isArray(list)||list.length>intervals.length||!Array.isArray(ratios)||!Number.isInteger(budget)||budget<1||budget>128||ratios.length>12||ratios.some(x=>!Number.isFinite(x)||x<=0||x>20))throw Error('Choose up to 12 targets above 0 through 20R and 1–128 trials.')
  if(ratios.length&&p.targetMode!=='Reward / risk')throw Error('Only fixed R targets can be varied.')
  const times=[...new Set([p.minutes,...list])]
  return [...new Set([p.target,...ratios])].flatMap(target=>times.map(minutes=>({minutes,target}))).map((x,i)=>({...x,skip:i>=budget?'Trial limit':!eligible(p.minutes,x.minutes)?'Incompatible resolution':''}))
}
export function transfer(p,variant,clock=false){
  const q={...structuredClone(p),minutes:variant.minutes,target:variant.target}
  if(!clock||p.minutes===q.minutes)return validate(q)
  if(q.minutes===43200||q.minutes<1||p.minutes<1)throw Error('Clock conversion needs a fixed interval')
  const convert=n=>{
    const period=n*p.minutes/q.minutes
    if(!Number.isInteger(period))throw Error('No exact whole-bar clock equivalent')
    return period
  }
  function visit(node){
    if(node.items)return node.items.forEach(visit)
    if(node.frame)return
    for(const [side,key] of [['left','a'],['right','b']]){
      if(['MACD','Signal'].includes(node[side]))throw Error('Fixed MACD clock unsupported')
      if(!['Open','High','Low','Close','Number','Volume','Body','Upper wick','Lower wick'].includes(node[side]))node[key]=convert(node[key])
    }
  }
  Object.values(q.rules).filter(Boolean).forEach(visit)
  q.cooldown=convert(q.cooldown)
  if(q.stopMode==='ATR'||q.targetMode==='ATR')q.atr=convert(q.atr)
  return validate(q)
}
function breakdown(a,m,trades){
  const labels=classify(a,m),regimes={}
  const byTime=new Map(a.map((bar,i)=>[bar.t,labels[i].trend]))
  for(const t of trades){
    const key=byTime.get(t.signal)||'Unknown'
    const group=regimes[key]??={n:0,pnl:0}
    group.n++;group.pnl+=t.pnl
  }
  return regimes
}
export function search(job,send=()=>{},cancel=()=>false){
  const {p,meta,rows,holdout,list,ratios,budget}=job
  validate(p)
  if(meta.symbol!==p.symbol||meta.minutes!==p.minutes||rows.length!==Math.floor(meta.count*.8)||!meta.hash||end(rows.at(-1).t,p.minutes)!==holdout||(p.symbol==='Synthetic'?!['Generated test','Synthetic'].includes(meta.venue):!['Kraken','Bitstamp'].includes(meta.venue))||p.market==='Futures')throw Error('Require matching guided history and protected cutoff')
  const trials=job.inspect?[job.variant]:grid(p,list,ratios,budget)
  if(rows.length*trials.filter(x=>!x.skip).length>2500000)throw Error('Reduce the search or date range.')
  const cache=new Map(),results=[],rankings=[]
  const limits=scenario(job.reference)
  const family=trials.length+(job.prior||0)
  // Align to complete weekly boundaries when comparing continuous daily and weekly bars.
  const align=eligible(p.minutes,10080)&&rows.length*p.minutes>=10080*32
  const dates=[.25,.5,.75,1].map(x=>x===1?holdout:rows[Math.floor(rows.length*x)].t)
    .map(t=>align?bucket(t,10080):t)
  for(const t of trials){
    if(cancel())throw Error('Cancelled')
    try{
      if(t.skip)throw Error(t.skip)
      const q=transfer(p,t,job.clock)
      if(!cache.has(q.minutes)){
        const a=prepare(rows,p.minutes,q.minutes,holdout)
        const bounds=dates.map(d=>a.findIndex(x=>x.t>=d)).map(i=>i<0?a.length:i)
        if(bounds[0]<3)throw Error('Insufficient warmup')
        const {signals}=compile(a,q,bounds[0])
        const atr=series(a,'ATR',q.atr)
        if((q.stopMode==='ATR'||q.targetMode==='ATR')&&!Number.isFinite(atr[bounds[0]-1]))throw Error('ATR warmup')
        cache.set(q.minutes,{a,bounds,signals,atr})
      }
      const {a,bounds,signals,atr}=cache.get(q.minutes)
      const test=(i,stress=false,half=0)=>{
        let from=bounds[i]
        let to=bounds[i+1]
        while(to>from&&end(a[to-1].t,q.minutes)>dates[i+1])to--
        if(half){
          const mid=align?bucket((dates[0]+dates[1])/2,10080):(dates[0]+dates[1])/2
          if(half===1)while(to>from&&end(a[to-1].t,q.minutes)>mid)to--
          else while(from<to&&a[from].t<mid)from++
        }
        if(to-from<4)throw Error('Too few complete bars')
        let screen
        const watch=limits&&account(limits)
        const ratio=limits?limits.capital/q.capital:1
        const observe=b=>{
          if(screen&&screen.state!=='Incomplete')return false
          const sample={...b}
          for(const k of ['opening','low','high','eq','balance'])sample[k]*=ratio
          screen=watch(sample)
          return false
        }
        const r=simulate(a,stress?{...q,fee:q.fee*1.5,slip:q.slip*1.5}:q,from,to,signals,atr,watch?{observe}:{})
        return {screen:screen||null,bootstrap:i===2&&!stress?blocks(r.trades,limits?job.reference.loss/ratio:null):null,from:a[from].t,to:end(a[to-1].t,q.minutes),bars:to-from,hours:r.stats['Avg hours'],ret:r.stats['Return %'],dd:r.stats['Max DD %'],streak:r.stats['Loss streak'],...metrics(r.trades),evidence:evidence(r.trades,family),benchmark:100*(a[to-1].c/a[from].o-1),...(job.inspect&&!stress&&i===2?{detail:{bars:a.slice(from,to),curve:r.curve,draw:r.draw,trades:r.trades,groups:{...r.breakdown,Regime:breakdown(a,q.minutes,r.trades)}}}:{})}
      }
      const train=[test(0)],stress=[test(0,true)]
      // Re-select on two earlier inner windows before scoring outer window 1.
      let inner=null
      try{
        const halves=[test(0,false,1),test(0,false,2)],shocks=[test(0,true,1),test(0,true,2)]
        const scores=halves.map((v,j)=>Math.min(v.ret,shocks[j].ret)/(1+v.dd+v.streak))
        if(halves.every((v,j)=>v.n>=5&&shocks[j].n>=5&&v.net.ev>0&&shocks[j].net.ev>0&&(!limits||[v,shocks[j]].every(x=>['Passed','Incomplete'].includes(x.screen?.state)))))inner=Math.min(...scores)
      }catch(e){if(e.message!=='Too few complete bars')throw e}
      rankings.push({...t,early:inner??0,train,stress})
      train.push(test(1));stress.push(test(1,true))
      const score=Math.min(...train.map((v,i)=>Math.min(v.ret,stress[i].ret)/(1+v.dd+v.streak)*Math.min(1,v.n/20)))
      const ok=train.every((v,i)=>(!limits||[v,stress[i]].every(x=>['Passed','Incomplete'].includes(x.screen?.state)))&&v.n>=10&&v.net.ev>0&&stress[i].n>=10&&stress[i].net.ev>0&&v.dd<q.drawdown&&stress[i].dd<q.drawdown)
      results.push({...t,inner,train,stress,score,ok,check:()=>({...test(2),stress:test(2,true).ret})})
      send({...t,train,score})
    }catch(e){results.push({...t,skip:e.message});send({...t,skip:e.message})}
  }
  // Freeze selection before the last exploratory window.
  for(const x of results){
    const near=results.filter(y=>y.minutes===x.minutes&&y.train).sort((a,b)=>a.target-b.target)
    const i=near.indexOf(x)
    x.stable=i>=0&&[near[i-1],near[i+1]].filter(Boolean).every(y=>y.ok)
  }
  const chosen=results.filter(x=>x.ok&&x.stable&&x.train.every((v,i)=>v.from===dates[i]&&v.to===dates[i+1])).sort((a,b)=>b.score-a.score)[0]
  for(const x of results)if(x.check){
    x.selected=x===chosen
    x.validation=x.check()
    delete x.check
  }
  return {dates,results,walk:walk(rankings,chosen,dates)}
}
