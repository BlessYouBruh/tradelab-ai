import {inSession} from './limits.mjs'
import {simulate,validate} from './simulator.mjs'
import {compile,series} from './rules.mjs'
export const profile={capital:10000,target:8,second:0,daily:5,total:10,model:'Static',lock:false,days:3,consistency:100,max:0,zone:'UTC',reset:'00:00',open:'00:00',close:'00:00',fee:0,payout:0,split:80}
const clocks=new Map()
function local(t,c){
  if(!clocks.has(c.zone))clocks.set(c.zone,new Intl.DateTimeFormat('sv-SE',{timeZone:c.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}))
  const [date,time]=clocks.get(c.zone).format(t).split(' ')
  return {date,time,day:Date.parse(date)-(time<c.reset?86400000:0)}
}
export function checkProfile(c){
  for(const [k,v] of Object.entries(profile))if(typeof v==='number'&&(!Number.isFinite(c[k])||c[k]<0))throw Error('Check '+k)
  if(typeof c.zone!=='string'||!c.zone.trim()||typeof c.lock!=='boolean'||Object.values(c).some(x=>typeof x==='number'&&x>1e12))throw Error('Check reset timezone, lock and amounts.')
  if(!c.capital||!c.target||!c.total||!c.daily||c.total>100||c.daily>100||c.consistency>100||!c.consistency||c.split>100||!Number.isInteger(c.days)||!Number.isInteger(c.max)||!['Static','Intraday','End of day'].includes(c.model))throw Error('Check challenge limits and whole quantities.')
  for(const v of [c.reset,c.open,c.close])if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error('Check trading hours.')
  local(0,c)
}
export function allowedEntry(t,c){
  const {date,time}=local(t,c)
  if(c.named&&c.timed)return inSession(c,date,time)
  return c.open===c.close||(c.open<c.close?time>=c.open&&time<c.close:time>=c.open||time<c.close)
}
export function account(c,target=c.target,state){
  checkProfile(c)
  const start=c.capital,days=new Set(state?.days)
  let {day,dayBase=start,previous=start,peak=start,possiblePeak=start,draw=0,best=0,observedPeak=start}=state||{}
  const floor=high=>Math.min(c.lock?start+(c.offset||0):Infinity,high-start*c.total/100)
  return b=>{
    const {day:key}=local(b.t,c)
    if(key!==day){
      best=Math.max(best,previous-dayBase)
      day=key;dayBase=previous
      if(c.model==='End of day')peak=Math.max(peak,previous)
    }
    const answer=(outcome,reason)=>{
      if(state)Object.assign(state,{day,dayBase,previous,peak,possiblePeak,draw,best,observedPeak,days:[...days]})
      return {state:outcome,reason,draw,days:days.size,time:b.next}
    }
    if(b.opened){
      days.add(day)
      if(!allowedEntry(b.t,c))return answer('Failed','Entry outside permitted hours')
    }
    if(c.max&&b.qty>c.max)return answer('Failed','Quantity limit')
    const low=Math.min(b.low,b.opening,b.eq),high=Math.max(b.high,b.opening,b.eq)
    observedPeak=Math.max(observedPeak,high)
    draw=Math.max(draw,100*(observedPeak-low)/observedPeak)
    const daily=c.named&&!c.referenceFirm.daily?-Infinity:dayBase-start*c.daily/100
    const before=floor(peak)
    if(c.model==='Intraday'){
      // The candle high may have occurred after an exit. Keep both bounds.
      possiblePeak=Math.max(possiblePeak,high)
      peak=Math.max(peak,b.uncertain?Math.max(b.opening,b.eq):high)
    }
    const threshold=Math.max(before,daily)
    const reason=before>=daily?'Overall loss':'Daily loss'
    if(c.soft&&low<=daily&&low>before)return answer('Uncertain','Daily pause would interrupt this path')
    if(c.named&&c.timed&&b.active){
      if(!allowedEntry(b.t,c))return answer('Uncertain','Position outside modeled session')
      if(!allowedEntry(b.next-1,c))return answer('Uncertain','Closeout inside candle')
    }
    if(b.opening<=threshold)return answer('Failed',reason+' at open')
    if(b.active&&local(b.next-1,c).day!==key)return answer('Uncertain','Daily reset inside an active candle')
    if(b.ambiguous)return answer('Uncertain','Stop and target both touched')
    if(b.eq<=threshold)return answer('Failed',reason+' at close')
    if(low<=threshold)return answer(b.uncertain?'Uncertain':'Failed',reason+' on floating equity')
    if(c.model==='Intraday'&&low<=floor(possiblePeak))return answer('Uncertain','Intraday peak and low order unknown')
    previous=b.balance
    const gain=b.balance-start
    const required=c.combine?Math.max(start*target/100,Math.max(best,b.balance-dayBase)/.55):start*target/100
    if(b.flat&&gain>=required&&days.size>=c.days&&(c.consistency===100||Math.max(best,b.balance-dayBase)<=gain*c.consistency/100+1e-8))return answer('Passed','Target and day rules met')
    return answer('Incomplete','More history or qualifying days needed')
  }
}
export function challenges(rows,strategy,c){
  checkProfile(c)
  const p=validate({...strategy,capital:c.capital})
  const warm=Math.floor(rows.length*.5),{signals}=compile(rows,p,warm),atr=series(rows,'ATR',p.atr)
  return batch(rows,c,warm,(start,until,observe)=>simulate(rows,p,start,until,signals,atr,{observe}))
}
export function batch(rows,c,warm,play){
  const dates=[]
  for(let i=warm;i<rows.length-10;i++)if(i===warm||local(rows[i-1].t,c).day!==local(rows[i].t,c).day)dates.push(i)
  const limit=Math.min(24,dates.length),runs=[]
  if(!limit)throw Error('More trading days are needed for this challenge.')
  for(let j=0;j<limit;j++){
    const start=dates[Math.floor(j*dates.length/limit)]
    const until=Math.min(rows.length,start+Math.min(1000,Math.ceil(rows.length/3)))
    let cursor=start,result,draw=0,phase=0
    for(const goal of c.second?[c.target,c.second]:[c.target]){
      phase++
      if(cursor+2>=until){result={state:'Incomplete',reason:'No history for next phase'};break}
      const evaluate=account(c,goal)
      play(cursor,until,(b,i)=>{
        result=evaluate(b);draw=Math.max(draw,result.draw)
        if(result.state!=='Incomplete'){cursor=i+1;return true}
      })
      if(result.state!=='Passed')break
    }
    runs.push({...result,phase,draw,start:rows[start].t,elapsed:result.state==='Passed'?(result.time-rows[start].t)/86400000:null})
  }
  return runs
}
