import {defaults,validate,sizeOrder} from './simulator.mjs'
import {compile,series,session,entrySession,leaf,groups} from './rules.mjs'
import {end,label} from './frames.mjs'
import {fresh,classify} from './regimes.mjs'
import {checkProfile,account,allowedEntry} from './challenge.mjs'
import {contract,settle,ticks} from './futures.mjs'
import {stats,monitor,breakdown} from './health.mjs'

const day=86400000
export const gates=['Frozen version','Compatible history','Untouched evaluation','Adequate sample','Costs and execution stress','Robustness','Forward evidence','Independent review']
export const validated=()=>false // No certification workflow or trusted adjudication exists.
const friction=p=>(p.spread/2+p.slip)/100
export function example(symbol,short=false){
  const p={...structuredClone(defaults),symbol,minutes:1,name:'EMA 20 example'}
  if(symbol==='Synthetic'){
    p.name='Synthetic MES · '+(short?'short':'long')
    Object.assign(p,{market:'Futures',lot:1,specified:true,multiplier:5,fee:0,slip:0,stop:.1,capital:50000})
    if(short)p.rules={'Short entry':{join:'AND',items:[{...leaf(),op:'<'}]},'Short exit':{join:'AND',items:[leaf()]}}
  }
  return p
}
export function create({id,name,version,p,balance,risk,exposure,profile,reference,created}){
  const demo=p.symbol==='Synthetic'
  if(!name?.trim()||!version||!id||!Number.isFinite(created)||![balance,risk,exposure].every(x=>Number.isFinite(x)&&x>0)||risk>balance||exposure>100||balance>1e9)throw Error('Check account name, balance, risk and exposure.')
  validate(p)
  if(demo?JSON.stringify(p)!==JSON.stringify(example('Synthetic',!!p.rules['Short entry'])):p.market!=='Spot'||p.carry||!['BTC/USD','ETH/USD'].includes(p.symbol))throw Error('Use a Kraken spot rule without financing or the synthetic MES exercise.')
  if(profile?.named&&balance!==profile.capital)throw Error('Match paper balance to the confirmed account size.')
  if(profile){profile={...profile,capital:balance};checkProfile(profile)}
  if(reference&&(reference.version!==version||reference.meta.symbol!==p.symbol||reference.meta.minutes!==p.minutes||reference.meta.venue!=='Kraken'||JSON.stringify(reference.p)!==JSON.stringify(p)))throw Error('Historical reference does not match this frozen version.')
  const a={id,name,version,p:structuredClone(p),balance,initial:balance,risk,exposure:Math.min(exposure,p.exposure),profile,reference:structuredClone(reference),created,
    instrument:demo?'SIM-MES':p.symbol,venue:demo?'Synthetic':'Kraken',demo,phase:1,mode:'Stopped',auto:false,events:[],trades:[],daily:{},guard:{},
    equity:balance,peak:balance,draw:0,fees:0,losses:0,revision:0,regime:['Unknown'],status:'WAIT',reason:'Start monitoring to observe new confirmed closes.'}
  if(reference?.result.level>=4)a.block='Historical health requires revalidation'
  return a
}
function record(a,t,state,reason,extra={}){
  a.status=state;a.reason=reason
  const event={id:a.id+'/'+(a.events.length+1),t,state,reason,venue:a.venue,instrument:a.instrument,version:a.version,frame:label(a.p.minutes),
    phase:a.phase,regime:a.regime,freshness:a.freshness||'Unknown',risk:a.block||a.guardian?.state||'Account limits',signal:a.lastClose??null,
    lastTrade:a.lastTick?.id,limits:{risk:a.risk,exposure:a.exposure,daily:a.p.daily,drawdown:a.p.drawdown},
    matched:a.matched||[],missing:a.missing||[],observations:a.observations||[],
    invalidation:'Entries expire at the next boundary, stale data, session or risk block. Open positions retain stops and targets.',...extra}
  a.events.push(event)
  return event
}
function cancel(a,t,reason){
  if(a.order)record(a,t,'WAIT',reason,{kind:'Cancelled',order:a.order})
  a.order=null
}
export function shouldAlert(memory,event,now){
  if(!['Signal','Entry','Exit','Risk','Gap','Health'].includes(event.kind)&&event.state!=='WAIT')return false
  const key=event.kind||event.reason
  if(memory.has(event.id)||now-(memory.get(key)??-Infinity)<5000)return false
  memory.set(event.id,now);memory.set(key,now)
  return true
}
export function switchInterval(a,minutes,now){
  if(a.mode!=='Running'||a.demo)return
  if(a.order?.dir)cancel(a,now,'Chart changed')
  a.started=now
  record(a,now,'WAIT',minutes===a.p.minutes?'Await next confirmed boundary':'Wrong interval · no new entries',{kind:'Interval'})
}
export function interrupt(a,t,reason){
  if(a.mode!=='Running')return
  cancel(a,t,'Unfilled order cancelled')
  a.mode='Paused';a.freshness='Unavailable';a.gapStart=a.lastTick?.t||a.started
  if(a.position)a.uncertain=true
  record(a,t,'WAIT',reason+(a.position?' · open outcome unknown. Review before resuming.':''),{kind:'Gap',from:a.gapStart})
}
export function start(a,t,auto=false,ack=false){
  if(a.mode==='Archived'||a.mode==='Running')throw Error('Select a stopped or paused account.')
  if(a.uncertain&&!ack)throw Error('Review the open-position gap first.')
  if(a.uncertain){
    a.block='Unresolved gap · exits only';a.position.gap=true
    a.uncertain=false
  }
  if(a.gapStart!=null)record(a,t,'WAIT','Unobserved interval · missed decisions unknown. No fills reconstructed.',{kind:'Recovery',from:a.gapStart})
  a.gapStart=null;a.started=t;a.firstStart??=t;a.mode='Running';a.auto=auto;a.lastTick=null;a.freshness='Waiting'
  a.matched=[];a.missing=[];a.observations=[];a.regime=['Unknown']
  record(a,t,a.block?'SUSPENDED':'WAIT',a.block||'Waiting for a new close after start.',{kind:'Start',auto})
}
export function stop(a,t,archive=false){
  if(a.position&&!archive)throw Error('Pause or queue an exit before stopping an open account.')
  interrupt(a,t,'Stopped observing')
  a.mode=archive?'Archived':'Stopped'
  record(a,t,'WAIT',a.position?'Archived unresolved position without a fill':a.mode,{kind:a.mode})
}
function suspend(a,t,reason){
  if(a.block)return
  a.block=reason
  if(a.order?.dir)cancel(a,t,'Entry cancelled by risk limit')
  record(a,t,'SUSPENDED',reason,{kind:'Risk'})
}
function mark(a,price,t,opened=false){
  const x=a.position
  const floating=x?x.dir*(price-x.price)*x.units:0
  a.equity=a.balance+floating
  a.peak=Math.max(a.peak,a.equity)
  a.draw=Math.max(a.draw,100*(1-a.equity/a.peak))
  const utc=Math.floor(t/day)
  const d=a.daily[utc]??={start:a.priorEquity??a.initial,entries:0,closed:0}
  if(opened)d.entries++
  if(a.equity<=d.start*(1-a.p.daily/100)&&!d.paused){
    d.paused=true
    record(a,t,'NO TRADE','UTC loss limit · no new entries until next day',{kind:'Risk'})
  }
  a.priorEquity=a.equity
  if(a.draw>=a.p.drawdown||a.equity<=0)suspend(a,t,'Strategy drawdown limit')
  if(a.profile&&!['Failed','Passed'].includes(a.guardian?.state)){
    const e=a.equity,c=a.profile
    a.guardian=account(c,a.phase===1?c.target:c.second,a.guard)({t,next:t+1,opening:e,eq:e,low:e,high:e,balance:a.balance,flat:!x,opened,active:!!x,qty:x?.qty||0})
    if(a.guardian.state==='Failed'||a.guardian.state==='Uncertain')suspend(a,t,a.guardian.reason)
    if(a.guardian.state==='Passed'){
      if(a.phase===1&&c.second&&!a.block){
        record(a,t,'WAIT','Phase one complete · fresh virtual balance for phase two',{kind:'Phase',balance:a.balance})
        a.phase=2;a.balance=a.equity=a.peak=a.priorEquity=a.initial;a.guard={};a.guardian=null;a.daily={};a.losses=0;a.draw=0
      }else suspend(a,t,'Generic target reached · review required')
    }
  }
}
function restriction(a,t){
  const d=a.daily[Math.floor(t/day)]
  if(a.block)return a.block
  if(!session(t,a.p)||a.profile&&!allowedEntry(t,a.profile))return 'Outside allowed entry session'
  if(d?.entries>=a.p.perDay||d?.paused)return 'Daily activity or loss limit'
  if(t<a.coolUntil)return 'Cooldown after exit'
}
function queue(a,t,dir,reason,atr){
  const state=dir===1?'BUY':dir===-1?'SELL':'EXIT'
  const event=record(a,t,state,reason,{kind:'Signal',created:t,dir})
  if(a.auto||!dir)a.order={id:event.id,created:t,signal:a.lastClose,dir,reason,atr,expires:dir?end(a.lastClose,a.p.minutes):null}
}
export function requestExit(a,t){
  if(a.mode!=='Running'||!a.position||a.order)throw Error('A running position without a pending exit is required.')
  queue(a,t,0,'User requested paper exit')
}
export function decide(a,{rows,now,symbol,minutes,status,confirmed,venue}){
  if(a.mode!=='Running')return
  const p=a.p
  a.freshness=a.demo?'Synthetic':status
  const wait=reason=>{
    a.matched=[];a.missing=[reason];a.observations=[];a.regime=['Unknown']
    if(a.order?.dir)cancel(a,now,reason)
    if(a.reason!==reason)record(a,now,'WAIT',reason)
  }
  if(symbol!==p.symbol||venue!==a.venue||minutes!==p.minutes)return wait('Incompatible chart · match the frozen market and interval')
  if(!fresh(rows,minutes,now,status,confirmed))return wait('Awaiting fresh, consecutive confirmed candles')
  const close=end(rows.at(-1).t,minutes)
  if(close<=a.started||close<=a.lastClose)return
  if(a.order?.dir)cancel(a,now,'Previous entry expired')
  if(a.lastClose&&a.lastClose>=a.started&&close>end(a.lastClose,minutes))record(a,now,'WAIT','Missed candle decisions · no replay',{kind:'Gap'})
  a.lastClose=close
  a.regime=classify(rows,minutes).at(-1).labels
  a.matched=[];a.missing=[]
  let compiled
  try{compiled=compile(rows,p,rows.length)}catch(e){return wait(e.message)}
  const i=rows.length-1
  a.observations=compiled.observations
  const results=compiled.signals.map(fn=>fn(i))
  for(const [k,name] of groups.entries())if(p.rules[name])(results[k]?a.matched:a.missing).push(name)
  const [long,short,exitLong,exitShort,filter]=results
  if(a.position){
    if(a.order)return
    if(a.position.dir===1?exitLong:exitShort){
      if(a.auto)return queue(a,now,0,'Confirmed exit rule')
      return record(a,now,'EXIT','Confirmed exit · observation only')
    }
    return record(a,now,a.block?'SUSPENDED':'HOLD',a.block||'Position open · exit not confirmed')
  }
  const block=restriction(a,now)
  if(block)return record(a,now,a.block?'SUSPENDED':'NO TRADE',block)
  if(!filter||long===short)return record(a,now,'NO TRADE',!filter?'Market filter missing':long?'Conflicting directions':'No entry rule matched')
  const atr=series(rows,'ATR',p.atr)[i]
  if([p.stopMode,p.targetMode].includes('ATR')&&!Number.isFinite(atr))return wait('ATR history incomplete')
  queue(a,now,long?1:-1,'Confirmed '+(long?'long':'short')+' entry · '+(a.auto?'await next observed trade':'observation only'),atr)
}
const mes=contract('MES','H27') // tick economics only. No real contract feed.
const costs={id:mes.id,slip:1,commission:100,exchange:0,broker:0}
function open(a,t,raw,order){
  const p=a.p,dir=order.dir
  const block=restriction(a,t)
  if(block)return record(a,t,'NO TRADE',block)
  let x=sizeOrder(p,dir,raw,a.equity,[],order.atr)
  if(a.demo){
    const price=(ticks(raw)+dir)/4,dist=5
    const risk=-settle(mes,{...costs,qty:1,entry:raw,exit:price-dir*dist,side:dir}).net/100
    x={price,dist,stop:price-dir*dist,target:price+dir*10,unitLoss:risk/5,qty:Math.floor(Math.min(a.risk,a.equity*p.size/100)/risk)}
  }
  const qty=Math.floor(Math.min(x.qty,a.risk/x.unitLoss/p.multiplier,a.profile?.max||Infinity,
    a.equity*a.exposure/100/(Math.max(x.price,raw)*(1+p.fee/100)*p.multiplier))/p.lot)*p.lot
  const units=qty*p.multiplier,fee=a.demo?qty:x.price*units*p.fee/100
  if(!(qty>0&&Number.isFinite(units)&&x.stop>0&&x.target>0&&dir*(raw-x.stop)>0&&dir*(x.target-raw)>0&&fee<a.balance))return record(a,t,'NO TRADE','Risk or exposure cannot support an eligible lot')
  a.position={...x,qty,units,dir,side:dir===1?'Long':'Short',fee,entry:t,raw,signal:order.signal,created:order.created,order:order.id,
    regime:a.regime,session:entrySession(t),reason:order.reason,initial:x.stop,risk:units*x.unitLoss}
  a.balance-=fee;a.fees+=fee
  record(a,t,'HOLD','Paper entry filled on a later trade',{kind:'Entry',...a.position})
  mark(a,raw,t,true)
}
function close(a,t,raw,reason){
  const x=a.position,p=a.p
  const price=raw*(1-x.dir*friction(p))
  const fee=price*x.units*p.fee/100
  const result=a.demo?settle(mes,{...costs,qty:x.qty,side:x.dir,entry:x.raw,exit:raw}):null
  const exitPrice=result?result.exitTicks/4:price
  const pnl=result?result.net/100:x.dir*(price-x.price)*x.units-fee-x.fee
  const cost=x.dir*(raw-x.raw)*x.units-pnl
  const trade={...x,exit:t,exitPrice,observedExit:raw,pnl,cost,hours:(t-x.entry)/3600000,exitReason:reason,
    exitCreated:reason==='Stop loss'||reason==='Take profit'?x.entry:a.order?.created??x.entry,guardian:a.guardian?.state||'No profile',phase:a.phase}
  a.balance+=pnl+x.fee;a.fees+=result?x.qty:fee
  a.losses=pnl<0?a.losses+1:0
  a.daily[Math.floor(t/day)].closed++
  if(a.order&&['Stop loss','Take profit'].includes(reason))cancel(a,t,'Protective exit superseded the pending market exit')
  a.trades.push(trade);a.order=null;a.position=null
  a.coolUntil=t+p.cooldown*p.minutes*60000
  record(a,t,'EXIT',reason,{kind:'Exit',trade})
  if(a.losses>=p.streak)suspend(a,t,'Losing streak limit')
  mark(a,raw,t)
  if(a.reference&&!a.demo&&a.initial===a.reference.p.capital){
    a.health=forward(a)
    if(a.health.level>=4)suspend(a,t,'Forward strategy deterioration')
    else if(a.health.level===3)record(a,t,'WAIT','Potential strategy deterioration',{kind:'Health'})
  }
}
export function forward(a){
  const valid=a.trades.filter(t=>!t.gap)
  if(!a.reference||a.demo||a.initial!==a.reference.p.capital)return {status:'Not evaluated',stats:stats(valid,a.initial)}
  const ref=a.reference
  const result=monitor(ref.result.observations.development,valid,a.initial,a.firstStart,a.lastTick.t,ref.config)
  const regimes=new Map(valid.map(x=>[x.signal,{labels:x.regime}]))
  return {...result,groups:breakdown(valid,regimes,a.initial,ref.config.min)}
}
export function tick(a,x,now){
  if(a.mode!=='Running'||x.symbol!==a.p.symbol||x.venue!==a.venue||x.snapshot||!Number.isSafeInteger(x.id)||x.id<=0||!Number.isSafeInteger(x.t)||!Number.isFinite(x.price)||x.price<=0)return
  const last=a.lastTick
  if(x.id<=a.highId||last&&x.t<last.t)return
  if(!Number.isFinite(now)||now-x.t>5000||x.t>now+1000||last&&(x.id!==last.id+1||x.t-last.t>30000))return interrupt(a,now,'Stale or missing trades')
  if(x.t<a.started)return
  a.lastTick=x;a.highId=x.id;a.freshness=a.demo?'Synthetic':'Live'
  const {t,price}=x
  mark(a,price,t)
  const pos=a.position,order=a.order
  if(pos){
    const d=pos.dir
    if(d*(price-pos.stop)<=0)return close(a,t,price,'Stop loss')
    if(d*(price-pos.target)>=0)return close(a,t,price,'Take profit')
    if(order&&t>order.created)return close(a,t,price,order.reason)
    if(a.p.even&&d*(price-pos.price)>=a.p.even*pos.dist)pos.stop=d===1?Math.max(pos.stop,pos.price):Math.min(pos.stop,pos.price)
    if(a.p.trail){
      const stop=price*(1-d*a.p.trail/100)
      pos.stop=d===1?Math.max(pos.stop,stop):Math.min(pos.stop,stop)
    }
  }else if(order&&t>order.created){
    if(t>=order.expires)return cancel(a,t,'Signal expired')
    a.order=null;open(a,t,price,order)
  }
}
export function demoStep(a){
  if(!a.demo||a.mode!=='Running')throw Error('Start a synthetic account first.')
  const n=a.step||0,d=a.p.rules['Short entry']?-1:1
  if(n>=4)throw Error('Exercise complete. Create a new account to repeat this synthetic scenario.')
  a.demoTime=Math.max(a.demoTime??Math.ceil(a.started/60000)*60000+60000,a.started)
  const t=a.demoTime+Math.floor(n/4)*60000,part=n%4
  const rows=Array.from({length:100},(_,i)=>{
    const c=5000+d*(i-99)*.25
    return {t:t-(100-i)*60000,o:c-d*.25,c,h:c+.5,l:c-.5,v:1}
  })
  if(!part){
    a.lastTick=null
    decide(a,{rows,now:t,symbol:'Synthetic',venue:'Synthetic',minutes:1,status:'Live',confirmed:true})
  }else tick(a,{symbol:'Synthetic',venue:'Synthetic',id:(a.highId||0)+1,t:t+part*1000,price:5000+d*[0,0,4,11][part]},t+part*1000)
  a.step=n+1
  return rows
}
export function csv(a,trades){
  const fields=['account','venue','instrument','version','phase','side','signal','created','entry','raw','price','qty','initial','stop','target','exitCreated','exit','observedExit','exitPrice','cost','pnl','hours','reason','exitReason','regime','guardian','gap']
  const quote=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,x=>typeof v==='number'?x:"'"+x).replaceAll('"','""')+'"'
  return [fields.join(','),...trades.map(x=>fields.map(k=>quote(({...x,account:a.name,version:a.version,venue:a.venue,instrument:a.instrument})[k])).join(','))].join('\r\n')
}
