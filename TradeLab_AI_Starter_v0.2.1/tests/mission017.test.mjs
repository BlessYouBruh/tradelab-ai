import test from 'node:test'
import assert from 'node:assert/strict'
import {rules,flexCycle} from '../assets/firms.mjs'
import {risk,portfolio,sample,freeze,record,health,targetMet} from '../assets/risk17.mjs'
const profile=rules('Lucid','LucidFlex',50000,'Evaluation','40% · DLL off')
const a={profile,prior:1200,peak:2500,high:0,today:-100,fee:90,payout:200,stamp:'T',daily:200,
 positions:[['MNQ',2,20000,19990,19970,20060],['MES',-1,6000,6002,6010,5980]]}
test('two adverse legs lock floor, include floating daily loss and stop exposure',()=>{
 const r=risk(a)
 assert.deepEqual([r.equity,r.floor,r.left,r.floating,r.day,r.atStop,r.stress],[51050,50100,950,-50,50,120,true])
 assert.equal(risk({...a,positions:[['ES',5,6000,5990,5980,6100]]}).over,true)
 assert.throws(()=>risk({...a,positions:[...a.positions,['MES',1,6000,6001,5998,6020]]}))
})
test('trailing equity, static reference, daily and combined exposure',()=>{
 const b={...a,profile:{size:50000,loss:2000},mode:'Intraday',high:3200}
 assert.equal(risk(b).failed,true)
 assert.equal(risk({...b,mode:'Static'}).left,3050)
 assert.equal(risk({...a,today:-150}).paused,true)
 const r=portfolio([a,b])
 assert.deepEqual([r.nominal,r.failed,r.left,r.fees,r.nas,r.sp],[100000,1,50,180,8,10])
 assert.throws(()=>portfolio([a,{...b,stamp:'different'}]))
})
test('version selection, consistency and funded limits',()=>{
 const p=rules('My Funded Futures','Rapid',50000,'Evaluation','Dec 2026 · DLL')
 assert.deepEqual([p.daily,p.max,p.days,p.consistency],[1000,4,2,50])
 assert.equal(targetMet(profile,3000,1201,3),false)
 assert.equal(targetMet(profile,3000,1200,3),true)
 const f=rules('Lucid','LucidFlex',50000,'Funded','Standard')
 assert.equal(flexCycle(f,1000,5,1500).request,750)
 assert.equal(risk({...a,profile:f}).max,3)
})
test('seeded blocks retain within-day loss before recovery and exclude small studies',()=>{
 const days=Array.from({length:30},()=>[{pnl:1000,mae:-10}])
 assert.equal(sample(days.slice(1),profile),null)
 assert.equal(sample(days,profile).median,3)
 days[0]=[{pnl:-1,mae:-2500},{pnl:2000,mae:0}]
 const result=sample(days,profile)
 assert.deepEqual(result,sample(days,profile))
 assert.ok(result.fail>0&&result.target+result.fail===300)
})
test('version copy, time ordering, no replay and fixed reviews',()=>{
 const report={settings:{root:'MNQ',profile},plan:{name:'original'},rows:[{train:{n:40,ev:1}}]}
 const b=freeze(report,0,'H27','Delayed',100)
 report.plan.name='revision'
 assert.equal(b.plan.name,'original')
 assert.throws(()=>freeze(report,0,'H27','Replay',100))
 let x=b
 const t={provider:'Test',gross:-5,cost:2,regime:'Trend',entry:101,exit:102}
 assert.throws(()=>record(b,t,101))
 assert.throws(()=>record(b,{...t,entry:100}))
 for(let i=0;i<20;i++)x=record(x,{...t,entry:101+i*2,exit:102+i*2})
 assert.equal(b.records.length,0)
 assert.throws(()=>record(x,t))
 assert.match(health(x),/drawdown \$140.*Below baseline/)
})
