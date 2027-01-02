import {gate} from './fusion.mjs'
import {products} from './futures.mjs'
import {compile,series,session} from './rules.mjs'
import {roll} from './frames.mjs'
import {allocation,flexCycle} from './firms.mjs'
import {exceptions} from './limits.mjs'
const round=x=>Math.round(x*100)/100
const tick=x=>Math.max(1,Math.round(x*4))/4
const avg=x=>x.reduce((a,b)=>a+b,0)/x.length

export function policy(a){
 const x=a.sequence||{start:0,end:150,count:1,cool:0,trail:0,even:0,partial:0,hold:0,daily:0}
 if(!['start','end','count','cool','trail','even','partial','hold','daily'].every(k=>Number.isInteger(x[k])&&x[k]>=0)||x.start>=x.end-1||x.end>150||!x.count||x.count>50||x.partial>=a.size||x.partial&&Math.min(...a.targets)<=1)throw Error('Check session window, trade limit and partial quantity. Partial exits require multiple contracts and targets above 1R.')
 return x
}
// Map completed signals to the following minute. In replay, rows is exclusively the visible prefix.
export function decisions(rows,p,orb=false,preview=false,pattern){
 const m=p.minutes,bars=roll(rows,1,m),out=new Map()
 if(!bars.length)return out
 let signals,atr
 if(!orb){
  try{signals=compile(bars,p,bars.length+1).signals}catch(e){
   if(preview&&e.message.includes('Insufficient'))return out
   throw e
  }
  if(p.stopMode==='ATR')atr=series(bars,'ATR',p.atr)
 }
 for(let i=0;i<bars.length;i++){
  const b=bars[i],at=(b.t-rows[0].t)/60000+m
  if(orb){
   if(at-m<30)continue
   const hi=Math.max(...rows.slice(0,30).map(x=>x.h)),lo=Math.min(...rows.slice(0,30).map(x=>x.l))
   if(hi>lo)out.set(at,{side:b.c>hi?1:b.c<lo?-1:0,width:hi-lo,reason:'30-minute opening range'})
  }else{
   const [l,s,x,y,filter]=signals.map(fn=>fn(i))
   const width=atr?atr[i]*p.stop:b.c*p.stop/100
   const active=session(b.t,p)&&session(b.t+m*60000,p)
   const side=!active||!filter||l===s||!(width>0)?0:l?1:-1
   out.set(at,{side,width,longExit:x,shortExit:y,reason:!active?'Outside strategy hours':!filter?'Market filter failed':l&&s?'Conflicting entries':!(width>0)?'Stop warming up':side?'Entry and filter matched':'Entry not met or warming up'})
  }
 }
 if(pattern){
  const allow=gate(rows,m,pattern)
  for(const [at,x] of out)if(x.side&&!allow(at,x.side)){x.side=0;x.reason='Pattern or context missing, opposed or warming up'}
 }
 return out
}
export function ledger(){return {pnl:0,position:null,pending:null,halt:false,trades:[],next:0,status:'WAIT',reason:'Waiting for the first close'}}
export function step(book,b,i,signal,a,target,automatic=true){
 const x=policy(a),point=products[a.root],fee=2*a.fee+a.ticks*point/2,f=a.profile
 if(book.gap)return
 if(book.last!=null&&b.t!==book.last+60000){book.gap=true;book.halt=true;book.pending=null;book.status='SUSPENDED';book.reason='Gap. Position outcome unknown.';return}
 book.last=b.t
 const cap=Math.min(x.daily||Infinity,f?.daily||Infinity,f?.loss||Infinity)
 const size=a.size,units={NQ:0,MNQ:0,ES:0,MES:0,[a.root]:size}
 const flex=f?.product==='LucidFlex'&&f.stage==='Funded'
 const max=flex?flexCycle(f,a.priorProfit??0,0,0).max:f?.max
 const restricted=f&&(allocation({...f,max},1,units).over!==false||!f.loss||f.product==='Trading Combine'&&exceptions[new Date(b.t).toISOString().slice(0,10)]==='00:00')
 if(restricted||book.pnl<=-cap)book.halt=true
 if(book.pending&&!book.halt&&!book.position&&i>=book.next&&book.trades.length<x.count&&i>=x.start&&i<x.end){
  const {side,width}=book.pending,r=tick(width),goal=tick(width*target),risk=size*(r*point+fee)
  if(risk>0&&risk<cap+book.pnl){
   book.position={at:i,entry:b.o,side,r,goal,stop:-r,left:size,realized:0,mae:0,favorable:0,ambiguous:false}
  }else book.halt=true
 }
 book.pending=null
 const p=book.position
 if(p){
  const open=p.side*(b.o-p.entry),hi=p.side*((p.side>0?b.h:b.l)-p.entry),lo=p.side*((p.side>0?b.l:b.h)-p.entry)
  const gross=d=>p.realized+p.left*point*d
  const net=d=>round(gross(d)-fee*size)
  let move,reason
  const exitsAtOpen=open<=p.stop||open>=p.goal||p.exit||x.hold&&i-p.at>=x.hold
  if(x.partial&&p.left===size&&open>=p.r&&open>p.stop){
   p.realized+=x.partial*p.r*point;p.left-=x.partial
  }
  if(open<=p.stop){move=open;reason='Stop gap'}
  else if(open>=p.goal){move=p.goal;reason='Target'}
  else if(p.exit||x.hold&&i-p.at>=x.hold){move=open;reason=p.exit?'Rule exit':'Timed exit'}
  else{
   p.mae=Math.min(p.mae,net(Math.max(lo,p.stop)))
   // Never credit pre-partial size above the partial price.
   const best=Math.min(hi,p.goal)
   const capGain=x.partial&&p.left===size&&best>p.r?x.partial*(best-p.r)*point:0
   p.favorable=Math.max(p.favorable,round(net(best)-capGain))
   if(lo<=p.stop){
    move=p.stop;reason='Stop'
    p.ambiguous=hi>=p.goal||!!(x.partial&&p.left===size&&hi>=p.r)
   }else{
    if(x.partial&&p.left===size&&hi>=p.r){
     p.realized+=x.partial*p.r*point;p.left-=x.partial
    }
    if(hi>=p.goal){move=p.goal;reason='Target'}
    else if(i+1===x.end){move=p.side*(b.c-p.entry);reason='Session end'}
    else{
     // Never retroactively tighten a stop on the bar that established it.
     if(x.even&&hi>=x.even/4)p.stop=Math.max(p.stop,0)
     if(x.trail)p.stop=Math.max(p.stop,hi-x.trail/4)
     if(p.side>0?signal?.longExit:signal?.shortExit)p.exit=true
    }
   }
  }
  p.mark=net(p.side*(b.c-p.entry))
  if(move!==undefined){
   const pnl=net(move)
   if(book.pnl+Math.min(p.mae,pnl)<=-cap)book.halt=true
   // Fixed-path benchmark uses the planned scale-out even on losing trades.
   const plannedWin=(x.partial*p.r+(size-x.partial)*p.goal)/size
   book.trades.push({pnl,cost:round(fee*size),risk:p.r*point*size,side:p.side,held:i-p.at+(exitsAtOpen?0:1),
    date:new Date(b.t).toISOString().slice(0,10),reason,mae:Math.min(p.mae,pnl),favorable:Math.max(p.favorable,pnl),ambiguous:p.ambiguous,
    theoretical:p.r/(p.r+plannedWin),required:(p.r+fee/point)/(p.r+plannedWin),partial:p.left<size})
   book.pnl=round(book.pnl+pnl);book.position=null;book.next=i+1+x.cool
  }
  if(book.pnl+(book.position?p.mae:0)<=-cap)book.halt=true
 }
 const can=i+1>=x.start&&i+1<x.end&&i+1>=book.next&&book.trades.length<x.count
 const side=signal?.side
 const allowed=can&&side&&size*(tick(signal.width)*point+fee)<cap+book.pnl
 book.status=book.halt?'SUSPENDED':book.position?book.position.exit?'EXIT':'HOLD':!can?'NO TRADE':allowed?side>0?'BUY':'SELL':side?'NO TRADE':'WAIT'
 book.reason=book.halt?(restricted?'Contract size, session restriction or incomplete profile rules':'Daily or planned loss allowance reached'):book.position?book.position.exit?'Exit at next open':'Simulated position open':!can?'Session, frequency or cooldown limit':side&&!allowed?'Planned risk exceeds remaining allowance':signal?.reason||'Awaiting complete signal bar'
 if(automatic&&['BUY','SELL'].includes(book.status))book.pending=signal
}
export function runDay(rows,map,a,target){
 const book=ledger()
 rows.forEach((b,i)=>step(book,b,i,map.get(i+1),a,target))
 return book.trades
}
export function context(rows){
 if(rows.length<21)return 'Building 21 closed minutes'
 const a=rows.slice(-21),b=a.pop(),h=Math.max(...a.map(x=>x.h)),l=Math.min(...a.map(x=>x.l))
 const change=b.c-a[15].c,mean=avg(a.map(x=>x.c)),range=avg(a.map(x=>x.h-x.l))
 const path=a.reduce((sum,x,i)=>sum+Math.abs(x.c-(a[i+1]||b).c),0)
 return (b.c>mean?'Above':b.c<mean?'Below':'At')+' 20m mean · '+(Math.abs(b.c-a[0].c)>path*.6?'Directional':'Mixed')+' · 5m move '+change.toFixed(2)+' · Mean range '+range.toFixed(2)+' · Relative volume '+(b.v/avg(a.map(x=>x.v))).toFixed(2)+'× · '+(b.c>h?'Break above':b.c<l?'Break below':'Inside')+' '+l+'–'+h
}
// One predeclared, disjoint label per morning: 10:14 close > 09:59 close.
// Condition on 09:55–09:59 direction only. Fit once on earlier mornings.
export function diagnostic(days,split){
 const rows=days.map(d=>({up:d[29].c>d[24].c,y:+(d[44].c>d[29].c)}))
 const early=rows.slice(0,split),late=rows.slice(split)
 if(!early.length||!late.length)return null
 const rate=a=>(1+a.reduce((s,x)=>s+x.y,0))/(a.length+2)
 const base=rate(early),models=[false,true].map(k=>rate(early.filter(x=>x.up===k)))
 const score=fn=>avg(late.map(x=>(fn(x)-x.y)**2))
 const bins=[false,true].map((k,i)=>{
  const a=late.filter(x=>x.up===k)
  return {n:a.length,error:a.length?models[i]-avg(a.map(x=>x.y)):null}
 })
 return {n:late.length,model:score(x=>models[+x.up]),constant:score(()=>base),neutral:.25,bins,available:false}
}
export function drift(base,later){
 if(!base||!later||base.n<30||later.n<30)return 'Insufficient evidence for a deterioration finding'
 const flags=[]
 if(later.ev<base.ev)flags.push('lower expectancy')
 if(later.net<base.net)flags.push('lower net win rate')
 if(later.dd>base.dd)flags.push('deeper drawdown')
 if(later.stress<=0)flags.push('cost-sensitive')
 return flags.length?'Review frozen version: '+flags.join(', '):'No deterioration flag in these historical windows'
}
