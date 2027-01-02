import {version as geometry} from './patterns.mjs'
import {gate,studyPatterns} from './fusion.mjs'
import {decisions,runDay,diagnostic,policy} from './session16.mjs'
import {compile,series,session,groups} from './rules.mjs'
import {validate} from './simulator.mjs'
import {roll} from './frames.mjs'
import {products} from './futures.mjs'
import {metrics} from './edge.mjs'
import {blocks,exceptions} from './limits.mjs'
import {evidence} from './evidence.mjs'
import {allocation,flexCycle} from './firms.mjs'

const money=n=>Math.round(n*100)/100
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
export const periods=[1,2,3,5,10,15,30,60,120,240,1440]
export function cleanDays(days,meta){
 check(meta.used===days.length&&days.length>=2&&meta.used===Math.floor(meta.mornings*.8)&&Object.hasOwn(products,meta.root)&&new RegExp('^'+meta.root+'[HMUZ]\\d{2}$').test(meta.key),'Incomplete or mismatched contract')
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Toronto',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 let end=0
 for(const day of days){
  check(day.length===150&&day[0].t>end&&clock.format(day[0].t)==='09:30','Incomplete or unordered Toronto morning')
  day.forEach(({t,o,h,l,c,v},i)=>check(t===day[0].t+i*60000&&t%60000===0&&Number.isSafeInteger(v)&&v>0&&[o,h,l,c].every(p=>Number.isSafeInteger(p*4)&&p>0)&&l<=Math.min(o,c)&&h>=Math.max(o,c),'Invalid or missing minute'))
  end=day.at(-1).t
 }
}
export function cash(side,move,root,size,fee,ticks){
 check([1,-1].includes(side)&&Number.isSafeInteger(move*4)&&Object.hasOwn(products,root)&&Number.isInteger(size)&&size>=1&&size<=100&&Number.isInteger(ticks)&&ticks>=0&&ticks<=100&&Number.isFinite(fee)&&fee>=0&&fee<=500&&Math.abs(fee*100-Math.round(fee*100))<1e-8,'Check whole contracts, ticks and cents')
 const cost=2*size*(Math.round(fee*100)+ticks*products[root]*25)
 return {cost:cost/100,pnl:(side*move*size*products[root]*100-cost)/100}
}
// Only full, aligned confirmation bars. Reset every indicator between mornings.
function signal(rows,p,m,orb,pattern){
 const allow=gate(rows,m,pattern)
 const bars=roll(rows,1,m)
 check(bars.length>=2,'Not enough complete bars before noon')
 if(orb){
  check(30%m===0||m===60,'Opening range needs a divisor of 30')
  const hi=Math.max(...rows.slice(0,30).map(x=>x.h)),lo=Math.min(...rows.slice(0,30).map(x=>x.l))
  for(const b of bars.filter(x=>x.t>=rows[0].t+30*60000)){
   const at=(b.t-rows[0].t)/60000+m
   if(at<150&&allow(at,b.c>hi?1:-1)&&(b.c>hi||b.c<lo))return {at,side:b.c>hi?1:-1,width:hi-lo,exit:150}
  }
  return null
 }
 const {signals:[long,short,closeLong,closeShort,filter]}=compile(bars,p,bars.length)
 const atr=p.stopMode==='ATR'?series(bars,'ATR',p.atr):null
 if(atr)check(Number.isFinite(atr.at(-2)),'Insufficient ATR warmup')
 for(let i=0;i<bars.length;i++){
  const b=bars[i],at=(b.t-rows[0].t)/60000+m
  if(at>=150||!filter(i)||long(i)===short(i)||!session(b.t,p)||!session(rows[at].t,p))continue
  const side=long(i)?1:-1,width=atr?atr[i]*p.stop:b.c*p.stop/100
  if(!(width>0)||!allow(at,side))continue
  let exit=150
  for(let j=i+1;j<bars.length;j++)if((side>0?closeLong:closeShort)(j)){exit=(bars[j].t-rows[0].t)/60000+m;break}
  return {at,side,width,exit}
 }
 return null
}
export function fill(rows,s,r,a,trace=null){
 const {at,side,width,exit}=s,{root,size,fee,ticks}=a
 const entry=rows[at].o,stop=Math.max(1,Math.round(width*4))/4,target=Math.max(1,Math.round(width*r*4))/4
 let out=rows.at(-1).c,held=150-at,worst=0,favorable=0,ambiguous=false,reason='noon'
 for(let i=at;i<150;i++){
  const b=rows[i],open=side*(b.o-entry)
  if(trace){
   const pnl=cash(1,Math.min(open,target),root,size,fee,ticks).pnl
   trace[i]={low:pnl,high:pnl,exit:true}
  }
  if(open<=-stop||open>=target||i===exit){
   out=open>=target?entry+side*target:b.o;held=i-at;worst=Math.min(worst,side*(out-entry));reason=open<=-stop?'gap':open>=target?'target':'rule';break
  }
  const low=side*((side>0?b.l:b.h)-entry),high=side*((side>0?b.h:b.l)-entry)
  favorable=Math.max(favorable,Math.min(target,high))
  worst=Math.min(worst,Math.max(-stop,low))
  if(trace)trace[i]={low:cash(1,Math.max(-stop,low),root,size,fee,ticks).pnl,high:cash(1,Math.min(target,high),root,size,fee,ticks).pnl,exit:low<=-stop||high>=target||i===149}
  if(low<=-stop||high>=target){
   ambiguous=low<=-stop&&high>=target
   out=entry+side*(low<=-stop?-stop:target);held=i-at+1;reason=low<=-stop?'stop':'target';break
  }
 }
 const result=cash(side,out-entry,root,size,fee,ticks)
 const point=products[root]*size
 return {...result,risk:stop*point,favorable:Math.max(result.pnl,favorable*point-result.cost),mae:worst*point-result.cost,held,ambiguous,reason,side,
  theoretical:stop/(stop+target),required:(stop+result.cost/point)/(stop+target),
  date:new Date(rows[at].t).toISOString().slice(0,10)}
}
// Two preselected single-entry settings. Join training mornings only.
export function jointDay(legs,budget,maxMicro){
 check(legs.length===2&&Number.isFinite(budget)&&budget>0&&Number.isInteger(maxMicro)&&maxMicro>0,'Check pair limits')
 const [a,b]=legs
 check(a.root!==b.root&&Object.hasOwn(products,a.root)&&Object.hasOwn(products,b.root)&&a.rows.length===150&&b.rows.length===150&&a.rows.every((x,i)=>x.t===b.rows[i].t&&x.t===a.rows[0].t+i*60000),'Synchronized minutes required')
 const open=[]
 let peak=0,high=0,bound=0,closed=0,worst=0,lowClosed=0,dd=0,overlap=0,excluded=0,highUnits=0,breach=false
 for(let i=0;i<150;i++){
  const fresh=legs.filter(l=>l.signal?.at===i)
  if(fresh.length){
   // Do not prioritize one leg on simultaneous entry. Reserve initial risk until exit.
   const planned=fresh.map(l=>{
    const trace=[],result=fill(l.rows,l.signal,l.target,l,trace)
    return {trace,result,units:l.size*(l.root.startsWith('M')?1:10)}
   })
   const all=open.concat(planned)
   const units=all.reduce((n,t)=>n+t.units,0)
   if(breach||units>maxMicro||money(all.reduce((n,t)=>n+t.result.risk+t.result.cost,0))>=money(budget+closed))excluded+=planned.length
   else{open.push(...planned);highUnits=Math.max(highUnits,units)}
  }
  if(open.length===2)overlap++
  // Use both adverse extremes together. Never offset with a possible winning exit.
  const low=closed+open.reduce((n,t)=>n+Math.min(0,t.trace[i].low),0)
  high=Math.max(high,closed+open.reduce((n,t)=>n+Math.max(0,t.trace[i].high),0))
  bound=Math.max(bound,high-low)
  worst=Math.min(worst,low)
  if(low<=-budget)breach=true
  const exits=open.filter(t=>t.trace[i].exit)
  const trough=closed+exits.reduce((n,t)=>n+Math.min(t.result.pnl,0),0)
  lowClosed=Math.min(lowClosed,trough);dd=Math.max(dd,peak-trough)
  for(const t of exits){closed=money(closed+t.result.pnl);open.splice(open.indexOf(t),1)}
  peak=Math.max(peak,closed)
 }
 return {closed,lowClosed,high,bound,worst:money(worst),dd:money(dd),highUnits,overlap,excluded,breach}
}
export function paired(inputs,budget,maxMicro){
 check(inputs.length===2&&inputs[0].key.slice(-3)===inputs[1].key.slice(-3),'Select two contracts from the same cycle.')
 const maps=inputs.map(l=>{
  cleanDays(l.days,l.meta)
  check(l.meta.digest===l.digest&&l.meta.key===l.key&&l.settings.root===l.meta.root&&!l.settings.sequence,'Use original single-entry archives')
  const {minutes,stop,target}=l.row,p={...l.plan,minutes,stop}
  check(Number.isInteger(minutes)&&minutes>0&&minutes<120&&target>0&&target<=20&&stop>0,'Invalid setting')
  if(!l.settings.orb)validate(p,'contract')
  return new Map(l.days.slice(0,Math.floor(.7*l.days.length)).map(rows=>[rows[0].t,{...l.settings,rows,target,signal:signal(rows,p,minutes,l.settings.orb,l.settings.pattern)}]))
 })
 const common=[...maps[0].keys()].filter(t=>maps[1].has(t))
 check(common.length,'No common complete training mornings.')
 const days=common.map(t=>jointDay(maps.map(m=>m.get(t)),budget,maxMicro))
 let equity=0,peak=0,high=0,draw=0,floating=0
 for(const d of days){
  floating=Math.max(floating,d.bound,high-equity-d.worst)
  high=Math.max(high,equity+d.high)
  draw=Math.max(draw,d.dd,peak-equity-d.lowClosed)
  equity=money(equity+d.closed);peak=Math.max(peak,equity)
 }
 return {days:days.length,net:equity,closed:money(draw),bound:money(floating),overlap:days.filter(d=>d.overlap).length,breaches:days.filter(d=>d.breach).length,excluded:days.reduce((s,d)=>s+d.excluded,0),units:Math.max(...days.map(d=>d.highUnits))}
}
export function summary(trades,a,family){
 const m=metrics(trades),e=evidence(trades,family),f=a.profile
 let scaleUnknown=false,scaleOver=false,highWater=0,adverseBound=0
 let equity=0,peak=0,dd=0,floating=0,losses=0,streak=0,maxDay=0,breach=false,calendar=false
 let dayStart=0,dayPeak=0,previous=null
 for(const x of trades){
  if(previous!==x.date){dayStart=equity;dayPeak=Math.max(dayPeak,equity);previous=x.date}
  if(f?.product==='LucidFlex'&&f.stage==='Funded'){
   const limit=flexCycle(f,dayStart,0,0).max
   if(limit==null)scaleUnknown=true
   else if((a.root.startsWith('M')?a.size/10:a.size)>limit)scaleOver=true
  }
  highWater=Math.max(highWater,equity+(x.favorable??0))
  adverseBound=Math.max(adverseBound,highWater-equity-x.mae)
  floating=Math.max(floating,peak-equity-x.mae)
  if(f?.loss){
   // High and low order within a trade is unknown. Screen the adverse ordering.
   const floor=f.model==='Intraday'&&f.product!=='LucidFlex'?Math.min(highWater-f.loss,f.lock??Infinity):f.model==='End of day'||f.product==='LucidFlex'?Math.min(dayPeak-f.loss,f.lock??(f.product==='LucidFlex'?100:Infinity)):-f.loss
   if(money(equity+x.mae)<=money(floor)||f.daily&&money(dayStart-equity-x.mae)>=f.daily)breach=true
  }
  if(f?.product==='Trading Combine'&&exceptions[x.date]&&exceptions[x.date]<'11:00')calendar=true
  equity=money(equity+x.pnl);peak=Math.max(peak,equity);dd=Math.max(dd,peak-equity)
  losses=x.pnl<0?losses+1:0;streak=Math.max(streak,losses);maxDay=Math.max(maxDay,equity-dayStart)
 }
 const units={NQ:0,MNQ:0,ES:0,MES:0,[a.root]:a.size}
 const over=f?.product==='LucidFlex'&&f.stage==='Funded'?(scaleOver?true:scaleUnknown?null:false):f?allocation(f,1,units).over:null
 const consistency=f?.product==='Trading Combine'&&f.target?maxDay>=.55*f.target:f?.consistency?equity<=0||100*maxDay>equity*f.consistency:null
 const mean=k=>trades.length?trades.reduce((v,t)=>v+t[k],0)/trades.length:null
 const uncertainty=blocks(trades,f?.loss)
 return {n:m.n,gross:m.gross.win,net:m.net.win,flat:m.gross.flat,win:m.gross.w,loss:m.gross.l,be:m.be,ev:m.net.ev,
  grossEv:m.gross.ev,cost:m.cost,realized:m.rr,factor:e.factor,dd,floating,adverseBound,streak,held:mean('held'),theory:mean('theoretical'),fixedCost:mean('required'),
  ambiguous:trades.filter(x=>x.ambiguous).length,uncertainty,adjusted:e.adjusted,over,breach,consistency,calendar,
  screen:!!(f&&(!f.loss||over!==false||breach||consistency||calendar)),stress:m.n?m.net.ev-m.cost:null}
}
import {benchmark,freezeModel} from './benchmark18.mjs'
import {sample} from './risk17.mjs'
export function revisionReasons(report){
 const a=report.settings,reasons=[]
 if(report.version!=='1.0.1'){
  if(a.sequence)reasons.push('time held on opening exits')
  if(a.sequence?.partial)reasons.push('break-even rate after partial exits')
  if(a.profile?.model==='Intraday')reasons.push('intraday trailing drawdown')
 }
 if(a.pattern?.startsWith('geometry-1/'))reasons.push('Geometry-1 pattern filter')
 return reasons
}
export function singleRevision(report,index,prior){
 const row=report?.rows?.[index]
 check(row&&report.meta?.digest&&revisionReasons(report).length,'Select an affected setting with its original archive available.')
 check(report.when&&Number.isSafeInteger(prior)&&prior>=0,'Select a valid saved report and prior trial count.')
 check(report.meta.root===report.settings.root&&report.meta.key?.slice(0,-3)===report.settings.root,'Contract mismatch. Original report unchanged.')
 const settings={...report.settings,frames:[row.minutes],targets:[row.target],stops:[row.stop],prior}
 if(settings.pattern)settings.pattern=settings.pattern.replace(/^geometry-1\//,geometry+'/')
 return {settings,plan:structuredClone(report.plan),original:{when:report.when,digest:report.meta.digest,index}}
}
export function research({meta,days,plan,settings:a},progress=()=>{}){
 cleanDays(days,meta)
 check(meta.root===a.root,'Archive changed')
 cash(1,0,a.root,a.size,a.fee,a.ticks)
 check(plan.positions===1&&!plan.trail&&!plan.even&&!plan.carry&&plan.targetMode==='Reward / risk','Use one position, fixed R, no trailing, break-even or carry')
 check(Object.keys(plan.rules).every(k=>groups.includes(k)),'Unsupported rule group')
 check([a.frames,a.targets,a.stops].every(values=>Array.isArray(values)&&new Set(values).size===values.length),'Remove duplicate trial values')
 check(a.frames.length&&a.targets.length&&a.stops.length&&a.targets.every(x=>Number.isFinite(x)&&x>0&&x<=20),'Select valid frames and targets')
 if(a.sequence)policy(a)
 const split=Math.floor(days.length*.7),rows=[],skips=[]
 const family=a.prior+a.frames.length*a.targets.length*a.stops.length
 check(Number.isSafeInteger(family)&&family>0&&a.frames.length*a.targets.length*a.stops.length<=250,'Choose up to 250 trials')
 for(const minutes of a.frames)for(const stop of a.stops){
  try{
   check(Number.isInteger(minutes)&&minutes>=1&&minutes<=1440,'Use whole minute bars')
   check(minutes<120,'Not enough complete bars inside 09:30–12:00')
   const p={...plan,minutes,stop}
   // Custom intervals use the same validator with the actual base for higher-frame checks.
   if(!a.orb)validate(p,'contract')
   const signals=days.map(d=>{
    if(!a.sequence)return signal(d,p,minutes,a.orb,a.pattern)
    if(a.orb&&30%minutes&&minutes!==60)throw Error('Incompatible opening range')
    const map=decisions(d,p,a.orb,false,a.pattern)
    if(![...map.keys()].some(k=>k<a.sequence.end))throw Error('No complete signal window before exit')
    return map
   })
   for(const target of a.targets){
    check(Number.isFinite(target)&&target>0&&target<=20,'Invalid target')
    let profit=0
    const trades=days.map((d,i)=>{
     if(!a.sequence)return signals[i]?[fill(d,signals[i],target,a)]:[]
     if(i===split)profit=0
     const fills=runDay(d,signals[i],{...a,priorProfit:profit},target)
     profit=money(profit+fills.reduce((s,t)=>s+t.pnl,0))
     return fills
    })
    const train=summary(trades.slice(0,split).flat(),a,family)
    const late=summary(trades.slice(split).flat(),a,family)
    rows.push({minutes,target,stop,train,late,simulation:sample(trades.slice(0,split),a.profile)})
   }
  }catch(e){skips.push(minutes+'m · '+e.message)}
  progress(rows.length,skips.length)
 }
 const ranked=rows.filter(x=>x.train.n>=10&&!x.train.screen).sort((x,y)=>(y.train.stress-y.train.floating/y.train.n)-(x.train.stress-x.train.floating/x.train.n))
 const best=ranked[0]
 const neighbors=best?rows.filter(x=>x!==best&&x.minutes===best.minutes&&(x.stop===best.stop||x.target===best.target)):[]
 const sensitive=neighbors.length===0||neighbors.some(x=>x.train.n<10||x.train.stress<=0||x.train.screen)
 const qualified=days.length-split>=30&&!sensitive&&!!(best&&best.train.uncertainty?.low>0&&best.train.stress>0&&best.late.n>=30&&best.late.uncertainty?.low>0&&best.late.adjusted<.05&&!best.late.screen)
 return {patternStudy:studyPatterns(days,split,meta,products[a.root]*a.size,cash(1,0,a.root,a.size,a.fee,a.ticks).cost),frozenModel:freezeModel(days,split,meta),benchmark:benchmark(days,split,products[a.root]*a.size,cash(1,0,a.root,a.size,a.fee,a.ticks).cost),diagnostic:diagnostic(days,split),meta,plan,settings:a,split,sensitive,rows,skips:[...new Set(skips)],best:rows.indexOf(best),qualified,family,
  from:days[0][0].t,through:days.at(-1).at(-1).t}
}
