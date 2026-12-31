import {run,simulate,validate} from './simulator.mjs'
import {compile,series} from './rules.mjs'
import {grid,standard} from './quant.mjs'
import {classify} from './regimes.mjs'
import {challenges} from './challenge.mjs'
import {end,missing} from './frames.mjs'

const day=86400000
export const defaults={unit:'Trades',width:40,min:24,block:4,alpha:.05,drop:0,comparisons:1}
export const statuses=['Not evaluated','Insufficient observations','Stable relative to research baseline','Potential deterioration','Deteriorating','Suspended pending review','Requires revalidation']
export function validateSettings(c){
  for(const [key,min,max] of [['width',1,2000],['min',10,500],['block',2,25],['comparisons',1,1000000]])
    if(!Number.isInteger(c[key])||c[key]<min||c[key]>max)throw Error('Check '+key+' ('+min+'–'+max+')')
  if(!['Trades','Days'].includes(c.unit)||!(c.alpha>0&&c.alpha<=.1)||!Number.isFinite(c.drop)||c.drop<0||c.min<c.block*3||c.unit==='Trades'&&c.width<c.min)throw Error('Check the minimum sample, window size, block length and warning limits.')
}
export function stats(trades,capital,span){
  let pnl=0,gain=0,loss=0,cost=0,wins=0,streak=0,longest=0,peak=capital,dd=0,squares=0
  const best=[0,0,0],n=trades.length
  for(const t of trades){
    const x=t.pnl
    pnl+=x;squares+=x*x;cost+=t.cost
    if(x>0){gain+=x;wins++;if(x>best[0]){best[0]=x;best.sort((a,b)=>a-b)}}
    if(x<0)loss-=x
    streak=x<0?streak+1:0;longest=Math.max(longest,streak)
    peak=Math.max(peak,capital+pnl);dd=Math.max(dd,100*(peak-capital-pnl)/peak)
  }
  const sd=n>1?Math.sqrt(Math.max(0,(squares-pnl*pnl/n)/(n-1))):0
  return {n,avg:n?pnl/n:null,pf:loss?gain/loss:null,ret:n?100*pnl/capital:null,win:n?100*wins/n:null,
    dd:n?dd:null,longest:n?longest:null,ratio:sd>0?pnl/n/sd:null,cost,fee:n?cost/n:null,
    frequency:span>0?n*30*day/span:null,top:gain?100*(best[0]+best[1]+best[2])/gain:null}
}
// Pair the most recent full blocks. The directional test discards exact ties.
// Accumulate the fair-coin upper tail without constructing huge factorials.
export function blockTest(base,recent,c,look){
  const blocks=Math.floor(Math.min(base.length,recent.length)/c.block)
  let worse=0,n=0
  for(let i=0;i<blocks;i++){
    let diff=0
    for(let j=1;j<=c.block;j++){
      const k=i*c.block+j
      diff+=base[base.length-k].pnl-recent[recent.length-k].pnl
    }
    if(diff!==0){n++;if(diff>0)worse++}
  }
  let p=1
  if(worse>n/2){
    let log=-n*Math.LN2
    for(let i=1;i<=n-worse;i++)log+=Math.log((n-i+1)/i)
    let term=Math.exp(log)
    p=term
    for(let i=worse;i<n;i++){term*=(n-i)/(i+1);p+=term}
  }
  return {p,n,worse,limit:c.alpha/(c.comparisons*look*(look+1))}
}
export function transition(last,signal){
  let {level=0,hits=0,clear=0}=last
  if(level>=5)return {level,hits,clear}
  if(signal==='thin')return {level:level>=3?level:1,hits:0,clear:0}
  if(signal==='loss'){
    hits++;clear=0
    level=Math.max(level,Math.min(5,2+hits))
  }else{
    hits=0
    clear=signal==='clear'?clear+1:0
    if(level<3||clear>=2)level=level===4?6:2
  }
  return {level,hits,clear}
}
export function breakdown(trades,regimes,capital,min){
  const groups=new Map()
  for(const t of trades){
    const labels=regimes.get(t.signal)?.labels||['Unknown']
    for(const key of [t.side,t.session,...labels]){
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(t)
    }
  }
  return Array.from(groups,([key,list])=>{
    const half=Math.floor(list.length/2)
    const first=stats(list.slice(0,half),capital),second=stats(list.slice(half),capital)
    const metrics=stats(list,capital)
    return {key,...metrics,first:first.avg,second:second.avg,
      reading:list.length<min?'Small sample':first.avg>0&&second.avg>0?'Both halves positive':first.avg<0&&second.avg<0?'Both halves negative':'Mixed or flat'}
  })
}
export function monitor(base,trades,capital,from,to,c){
  validateSettings(c)
  const events=[],rolling=[]
  let last={},start=0,look=0,previous=from
  const reference=stats(base,capital)
  function observe(stop,time,complete){
    const sample=trades.slice(start,stop),recent=stats(sample,capital,time-previous)
    if(complete)look++
    const enough=complete&&Math.min(sample.length,base.length)>=c.min
    const test=enough?blockTest(base,sample,c,look):null
    const delta=enough?recent.avg-reference.avg:null
    const signal=!enough?'thin':test.p<=test.limit&&delta< -c.drop?'loss':delta>=0?'clear':'inconclusive'
    last=transition(last,signal)
    const reason=signal==='thin'?'Incomplete window or too few trades':signal==='loss'?'Lower mean and repeated block losses beyond the review limit':signal==='clear'?'Mean matched or exceeded the reference':'A lower mean alone cannot distinguish decay from variation'
    events.push({from:previous,to:time,recent,test,delta,signal,reason,look,complete,...last,status:statuses[last.level]})
    start=stop;previous=time
  }
  const timeMode=c.unit==='Days',duration=c.width*day
  if(timeMode){
    let i=0
    for(let t=from+duration;t<=to;t+=duration){
      while(i<trades.length&&(trades[i].exit<t||t===to&&trades[i].exit===to))i++
      observe(i,t,true)
    }
  }else{
    for(let i=c.width;i<=trades.length;i+=c.width)observe(i,trades[i-1].exit,true)
  }
  if(start<trades.length||!events.length||timeMode&&previous<to)observe(trades.length,to,false)
  // Only non-overlapping review boundaries advance the state. Rolling points are descriptive.
  let left=0
  const stride=Math.max(1,Math.ceil(trades.length/240))
  for(let i=0;i<trades.length;i++){
    const t=trades[i].exit
    if(timeMode){while(left<i&&trades[left].exit<=t-duration)left++}
    else left=Math.max(0,i+1-c.width)
    if(i%stride===0||i===trades.length-1)rolling.push({t,...stats(trades.slice(left,i+1),capital,t-(timeMode?Math.max(from,t-duration):left?trades[left-1].exit:from))})
  }
  const tail=timeMode?trades.filter(t=>t.exit>to-duration):trades.slice(-c.width)
  const current=stats(tail,capital,timeMode?Math.min(duration,to-from):to-(trades.at(-c.width-1)?.exit??from))
  const completed=events.findLast(x=>x.complete)
  const decision=completed||events.at(-1)
  const level=events.at(-1).level>=3?events.at(-1).level:current.n<c.min?1:decision.level
  return {events,rolling,current,level,status:statuses[level],decision}
}
export function review({rows,total,p,config,profile},progress=()=>{}){
  if(!Number.isInteger(total)||total<300||total>50000||rows.length!==Math.floor(total*.8)||missing(rows,p.minutes))throw Error('Use 300–50,000 consecutive bars with the final 20% excluded.')
  if(p.market==='Futures')throw Error('Authorized dated contracts and verified trading sessions are required.')
  validateSettings(config)
  progress(.05,'Replaying the frozen rules…')
  const [train,test]=run(rows,p,false,total).parts
  const start=rows[test.start].t,finish=end(rows.at(-1).t,p.minutes)
  const baseline=stats(train.trades,p.capital,start-rows[0].t)
  const validation=stats(test.trades,p.capital,finish-start)
  const {signals}=compile(rows,p,test.start),atr=series(rows,'ATR',p.atr)
  const sensitivity=grid(p,standard).map(patch=>{
    const variant={...p,...patch}
    try{validate(variant)}catch{return {...patch,ret:null}}
    const result=simulate(rows,variant,test.start,rows.length,signals,atr)
    return {...patch,ret:result.trades.length?result.stats['Return %']:null}
  })
  progress(.35,'Checking closed market conditions…')
  const tape=classify(rows,p.minutes)
  const byTime=new Map(rows.map((b,i)=>[b.t,tape[i]]))
  const groups=breakdown(test.trades,byTime,p.capital,config.min)
  const development=breakdown(train.trades,byTime,p.capital,config.min)
  progress(.6,'Comparing earlier and later trades…')
  const result=monitor(train.trades,test.trades,p.capital,start,finish,config)
  let index=-1
  for(const event of result.events){
    while(index+1<rows.length&&end(rows[index+1].t,p.minutes)<=event.to)index++
    event.regime=tape[index]?.labels||['Unknown']
  }
  const {current}=result
  const notes=[]
  if(sensitivity.some(x=>x.ret>0)&&sensitivity.some(x=>x.ret<0))notes.push('Nearby stop and target settings changed the sign of the historical return.')
  if(current.n&&baseline.n){
    if(current.avg<baseline.avg)notes.push('Average profit per trade fell.')
    if(current.dd>baseline.dd)notes.push('The decline from a prior peak grew.')
    if(current.fee>baseline.fee)notes.push('Average modeled cost rose. Position size can also change costs.')
    if(current.top>50)notes.push('Three trades account for over half the gains.')
    if(current.longest>baseline.longest)notes.push('The losing streak lengthened.')
  }
  if(current.frequency!=null&&baseline.frequency>0&&Math.abs(current.frequency/baseline.frequency-1)>.25)notes.push('Trading frequency changed by more than a quarter.')
  const share=(set,k)=>set.filter(x=>x.trend===k).length/set.length
  const earlier=tape.slice(0,test.start),later=tape.slice(test.start)
  const shift=['Bullish trend','Bearish trend','Sideways','Unknown'].map(key=>({key,before:share(earlier,key),after:share(later,key)}))
  if(shift.some(x=>Math.abs(x.before-x.after)>.15))notes.push('The mix of trends changed. This does not establish a cause.')
  progress(.8,'Checking account restrictions…')
  const runs=profile?challenges(rows,p,profile):[]
  if(runs.some(x=>x.state==='Failed'))notes.push('A generic challenge failed. Review the account limits separately.')
  if(runs.some(x=>['Uncertain','Incomplete'].includes(x.state)))notes.push('Some generic starts were uncertain or incomplete.')
  return {...result,baseline,validation,start,finish,groups,development,shift,notes,runs,sensitivity,condition:tape.at(-1),
    observations:{development:train.trades,validation:test.trades},paper:null}
}
