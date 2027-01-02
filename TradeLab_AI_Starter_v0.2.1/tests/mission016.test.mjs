import test from 'node:test'
import assert from 'node:assert/strict'
import {pine} from '../assets/pine.mjs'
import {defaults} from '../assets/simulator.mjs'
import {leaf} from '../assets/rules.mjs'
import {ledger,step,runDay,decisions,drift,diagnostic,policy} from '../assets/session16.mjs'
import {summary} from '../assets/contract-study.mjs'
import {rules} from '../assets/firms.mjs'
const p={...defaults,symbol:'Synthetic',minutes:1,rules:{'Long entry':{...leaf(),frame:5,b:2}}}
const opts={root:'MNQ',from:1,to:2000000000000,commission:2,contracts:1,ticks:1}
const a={root:'MNQ',fee:2,ticks:1,size:1,targets:[2],sequence:{start:0,end:150,count:3,cool:0,trail:0,even:0,partial:0,hold:0,daily:200}}
const s={side:1,width:1}
const t=Date.UTC(2026,0,6,14,30)
const bar=(i,o=100,h=100,l=100,c=o)=>({t:t+i*60000,o,h,l,c,v:4})
test('indicator has no orders or transport, confirmed alerts only, prior higher bar',()=>{
 const text=pine(p,{...opts,mode:'indicator'})
 assert(text.startsWith('//@version=6\nindicator('))
 assert(!/strategy\.|webhook|https:/.test(text))
 for(const needle of ['[1], lookahead = barmerge.lookahead_on','confirmed = barstate.isconfirmed and ready','longSetup = confirmed','alertcondition(enableNotice and longSetup','FORMING · unverified','exitLong','inHours'])assert(text.includes(needle))
 assert(pine(p,opts).includes('strategy.entry'))
 for(const code of [text,pine(p,opts)])assert(code.includes('str.contains(syminfo.ticker, "!")'))
 assert(pine({...p,revision16:'MNQZ26 saved'},opts).includes('syminfo.ticker != "MNQZ2026"'))
 assert.throws(()=>pine({...p,trail:1},{...opts,mode:'indicator'}))
 assert.throws(()=>pine(p,{...opts,mode:'order'}))
})
test('closed higher interval cannot respond to future highs',()=>{
 const d=Array.from({length:20},(_,i)=>bar(i,100+i,101+i,100+i,101+i))
 const first=decisions(d.slice(0,10),p,false,true)
 assert.equal(first.get(10).side,1)
 assert.equal(decisions(d.slice(0,9),p,false,true).size,0)
 d[10].h=999
 assert.deepEqual(decisions(d,p).get(10),first.get(10))
})
test('next-open entry, one contract, risk limits and simultaneous stop and profit',()=>{
 const b=ledger()
 step(b,bar(0),0,s,a,2)
 assert.equal(b.status,'BUY');assert.equal(b.position,null)
 step(b,bar(1,100,102,99),1,null,a,2)
 assert.equal(b.pnl,-7);assert(b.trades[0].ambiguous)
 const c=ledger()
 step(c,bar(0),0,s,{...a,size:30},2)
 assert.equal(c.status,'NO TRADE')
})
test('no stop tightening on the establishing bar and next gap price retained',()=>{
 const b=ledger(),x={...a,sequence:{...a.sequence,trail:4,even:4}}
 step(b,bar(0),0,s,x,3)
 step(b,bar(1,100,102,99.5,101.5),1,s,x,3)
 assert.equal(b.position.stop,1)
 step(b,bar(2,100.5,102,99),2,null,x,3)
 assert.equal(b.pnl,-4)
})
test('short partial and remaining exit charge each contract once',()=>{
 const x={...a,size:2,sequence:{...a.sequence,partial:1}},b=ledger()
 step(b,bar(0),0,{...s,side:-1},x,2)
 step(b,bar(1,100,100,99),1,null,x,2)
 assert.equal(b.position.left,1)
 step(b,bar(2,99,99,98),2,null,x,2)
 assert.equal(b.pnl,-4);assert.equal(b.trades[0].cost,10)
 assert.throws(()=>policy({...x,size:1}))
})
test('frequency, timed exits, cooldown and daily guard',()=>{
 const rows=Array.from({length:20},(_,i)=>bar(i))
 const map=new Map(rows.map((_,i)=>[i+1,s]))
 const x={...a,sequence:{...a.sequence,cool:2,hold:1,count:2}}
 const trades=runDay(rows,map,x,2)
 assert.equal(trades.length,2);assert(trades.every(x=>x.reason==='Timed exit'&&x.pnl===-5))
 assert.equal(runDay(rows.slice(0,5),map,x,2).length,1)
 assert.equal(runDay(rows,map,{...x,sequence:{...x.sequence,daily:10}},2).length,1)
})
test('gap suspends, limits apply before entry, consistency groups same-day trades',()=>{
 const b=ledger()
 step(b,bar(0),0,s,a,2)
 step(b,bar(2),2,null,a,2)
 assert.equal(b.status,'SUSPENDED');assert.equal(b.trades.length,0)
 const f=rules('Lucid','LucidFlex',50000,'Evaluation','40% · DLL off')
 const c=ledger()
 step(c,bar(0),0,s,{...a,profile:f,size:50},2)
 assert.equal(c.status,'SUSPENDED')
 const tr=[1,1,2,3].map(date=>({date,pnl:100,cost:5,mae:-10}))
 assert(summary(tr,{...a,profile:f},4).consistency)
})
test('one fixed label per session, training-only smoothing and no calibrated live probability',()=>{
 const rows=Array.from({length:4},(_,day)=>Array.from({length:50},(_,i)=>bar(i,100,102,99,i===44&&day<3?101:100)))
 const result=diagnostic(rows,2)
 assert.equal(result.model,.3125);assert.equal(result.n,2);assert.equal(result.available,false)
 rows[3][49].c=999
 assert.deepEqual(result,diagnostic(rows,2))
})
test('review does not promote thin evidence or mutate frozen baseline',()=>{
 const b=Object.freeze({n:40,ev:2,net:.5,dd:30})
 assert.match(drift(b,{n:16}),/Insufficient/)
 assert.match(drift(b,{n:30,ev:1,net:.4,dd:40,stress:-1}),/deeper drawdown/)
})
