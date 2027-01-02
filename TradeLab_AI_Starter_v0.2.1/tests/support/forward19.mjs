// In-process feasibility probe. No transport, account, credentials, file writer or network.
import {features,assess} from '../../assets/benchmark18.mjs'
import {contract} from '../../assets/futures.mjs'
const minute=60000
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Toronto',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const fields='c,contract,final,h,l,o,source,t,v'
function check(ok){if(!ok)throw Error('Suspended: invalid fixture or timing')}
export function fixtureCollector(snapshot,month,now){
 const model=structuredClone(snapshot),instrument=contract(model.root,month)
 check(model.version==='trend18-v1'&&model.frozenAt>model.through&&model.frozenAt<=now())
 const records=[],days=new Set()
 let bars=[],lastSeen=0
 function receive(b){
  const arrival=now()
  check(b&&Object.keys(b).sort().join(',')===fields&&b.source==='generated-fixture'&&b.final===true&&b.contract===instrument.id)
  check(Number.isSafeInteger(b.t)&&b.t%minute===0&&b.t>model.frozenAt&&b.t<Date.parse(instrument.expiration))
  check(Number.isSafeInteger(arrival)&&arrival>=lastSeen&&arrival>=b.t+minute&&arrival-b.t-minute<=5000)
  check([b.o,b.h,b.l,b.c].every(v=>Number.isSafeInteger(v*4)&&v>0)&&b.h>=Math.max(b.o,b.c)&&b.l<=Math.min(b.o,b.c)&&Number.isSafeInteger(b.v)&&b.v>0)
  if(clock.format(b.t)==='09:30'){
   check(!days.has(b.t))
   days.add(b.t);bars=[]
  }else check(bars.length&&bars.at(-1).t+minute===b.t&&bars.length<60)
  bars.push({...b});lastSeen=arrival
  if(bars.length===30){
   const {state}=features(bars)
   for(const h of model.horizons){
    const p=h.states[state]
    records.push({source:b.source,contract:instrument.id,version:model.version,digest:model.digest,frozenAt:model.frozenAt,
     origin:b.t+minute,issued:arrival,horizon:h.minutes,due:b.t+minute*(1+h.minutes),p,base:h.base,pred:p>.5})
   }
  }
  for(const r of records)if(r.due===b.t+minute&&r.y===undefined){
   check(r.issued<r.due)
   r.y=+(b.c>bars[29].c);r.received=arrival
  }
 }
 return {receive,ledger:()=>structuredClone(records),summary(minutes){
  const rows=records.filter(r=>r.horizon===minutes&&r.y!==undefined)
  const {n,accuracy,balanced,precision,recall,brier,baseline,calibration,blockDelta}=assess(rows)
  return {n,accuracy,balanced,precision,recall,brier,baseline,calibration,blockDelta,independent:0,enabled:false}
 }}
}
