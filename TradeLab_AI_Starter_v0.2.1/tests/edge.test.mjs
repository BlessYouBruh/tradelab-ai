import test from 'node:test'
import assert from 'node:assert/strict'
import {transfer,model,targetNet,metrics,planned,prepare,grid,search,eligible} from '../assets/edge.mjs'
import {inspectCSV} from '../assets/access.mjs'
import {defaults} from '../assets/simulator.mjs'
import {contract,settle} from '../assets/futures.mjs'
const close=(a,b)=>assert(Math.abs(a-b)<1e-9)
const p={...structuredClone(defaults),symbol:'Synthetic'}
const rows=Array.from({length:1460},(_,i)=>{
 const t=Date.UTC(2021,0,1)+i*86400000,o=100+6*Math.sin(i/14)
 return {t,o,c:o+Math.cos(i/3),h:o+2,l:o-1.2,v:3}
})
const holdout=rows.at(-1).t+86400000
const job={p,meta:{symbol:'Synthetic',venue:'Synthetic',minutes:1440,count:1826,hash:'fixture'},rows,holdout,budget:48,list:[10080,43200],ratios:[.5,1,2,3]}
test('gross target uses the original long or short stop and handles invalid risk',()=>{
 for(const dir of [1,-1]){
  const x={price:100,initial:100-dir*5,stop:100+dir,target:100+dir*10,dir}
  assert.equal(planned(x),2)
  for(const initial of [undefined,100,Infinity,null,100+dir])assert.equal(planned({...x,initial}),null)
 }
})
test('break-even and net reward by hand',()=>{
 for(const [r,be] of [[1,.5],[2,1/3],[3,.25]]){
  close(model(.4,r,0).be,be);close(model(be,r,0).ev,0)
 }
 close(model(.4,2,.1).ev,.1);close(model(.4,2,.1).be,1.1/3);close(model(.4,2,.1).required,1.75)
 assert.equal(model(0,1,0).required,null)
 assert(model(.6,.5,1).be>1)
 for(const c of [-1,NaN,null,Infinity])assert.throws(()=>model(.4,1,c))
 assert(model(.8,.1,.2).ev<model(.4,2,.1).ev)
})
test('gross flat pays costs, realized unequal R, no double count',()=>{
 const a=[{pnl:18,cost:2,risk:10},{pnl:-12,cost:2,risk:20},{pnl:-2,cost:2,risk:5}]
 const x=metrics(a)
 close(x.net.ev,4/3);close(x.gross.ev,10/3);close(x.netR,(1.8-.6-.4)/3)
 close(x.gross.flat,1/3);close(x.net.flat,0);close(x.be,(10*2/3+2)/30)
 assert.equal(metrics([]).be,null);assert.equal(metrics(a.slice(0,1)).be,null)
 for(const risk of [0,undefined])assert.equal(metrics([{...a[0],risk}]).netR,null)
})
test('one tick cash per outright contract in both directions',()=>{
 for(const [root,cents] of Object.entries({NQ:500,MNQ:50,ES:1250,MES:125})){
  const c=contract(root,'H27')
  for(const side of [1,-1]){
   const x={id:c.id,qty:2,side,entry:5000,exit:5000+side*.25,slip:0,commission:50,exchange:10,broker:5}
   assert.equal(settle(c,x).net,2*cents-260)
   assert.throws(()=>settle(c,{...x,qty:1.5}))
  }
 }
})
test('authorized preview preserves market and side, rejects duplicates and off-grid prices',()=>{
 const config={market:'MNQ',symbol:'MNQH26',side:'Trades',minutes:1,start:0,until:Date.now()}
 const text='utc,open,high,low,close,volume\n2026-01-01T00:00:00Z,100,102,99,101,2\n2026-01-01T00:02:00Z,101,103,100,101,4'
 assert.equal(inspectCSV(text,config).gaps,1)
 assert.throws(()=>inspectCSV(text.replace('00:02','00:00'),config))
 assert.throws(()=>inspectCSV(text.replace('102','102.1'),config))
 assert.throws(()=>inspectCSV(text,{...config,market:'NQ'}))
 assert.throws(()=>inspectCSV(text,{...config,market:'NAS100',symbol:'US100'}))
 assert.equal(inspectCSV(text,{...config,market:'US500',symbol:'SPX/USD',side:'Bid'}).rows.length,2)
})
test('complete intervals exclude crossing bars, missing and partial data',()=>{
 const a=rows.slice(0,10).map((b,i)=>({...b,t:i*60000}))
 assert.deepEqual(prepare(a,1,3,5*60000).map(x=>[x.t,x.v]),[[0,9]])
 assert.throws(()=>prepare(a.filter((_,i)=>i!==3),1,5,600000))
 assert.throws(()=>prepare([{...a[0],partial:true}],1,1,60000))
 assert.equal(eligible(60,5),false);assert.equal(eligible(1,2),true);assert.equal(eligible(1,-1),false)
 assert.throws(()=>prepare(a,1,7,600000))
})
test('grid logs failed trials, reruns ratios and protects immutable input',()=>{
 const original=structuredClone(job),seen=[]
 const out=search(job,x=>seen.push(x)),a=out.results
 assert.deepEqual(job,original);assert.equal(seen.length,12)
 assert.deepEqual(search(job),out)
 assert.notEqual(a[0].validation.ret,a[3].validation.ret)
 assert.notEqual(a[0].validation.ret,a[1].validation.ret)
 assert.match(a[2].skip,/Insufficient/)
 for(const x of a.filter(x=>x.validation)){
  assert(x.validation.to<=holdout&&x.validation.from>=out.dates[2])
  assert(x.train[1].to<=out.dates[2])
 }
 assert.equal(a.filter(x=>x.selected).length,1)
 assert(!search({...job,p:{...p,fee:5}}).results.some(x=>x.selected))
 assert.throws(()=>search(job,()=>{},()=>true))
 assert.equal(grid(p,[10080],[1,3],1).filter(x=>x.skip).length,5)
 assert.throws(()=>grid(p,[],[0],1))
 assert.throws(()=>search({...job,holdout:holdout+1}))
 assert.throws(()=>search({...job,meta:{...job.meta,venue:'US100'}}))
})
test('later observations cannot alter training ranking or frozen selection',()=>{
 const other=rows.map((x,i)=>i<1095?x:{...x,h:160,l:40})
 const project=r=>r.results.map(x=>[x.score,x.selected])
 assert.deepEqual(project(search(job)),project(search({...job,rows:other})))
})


test('MES planned gross 2R and net 46.75 / 28.25 for either direction',()=>{
 for(const dir of [-1,1])close(targetNet({dir,price:5000,initial:5000-dir*5,target:5000+dir*10,qty:1,units:5,fee:1,risk:28.25},null,true),46.75/28.25)
})

test('clock transfer preserves durations only when exact and leaves confirmations alone',()=>{
 const base={...structuredClone(p),minutes:60,cooldown:4}
 base.rules['Long exit'].items[0].frame=1440
 const alt=transfer(base,{minutes:240,target:2},true)
 assert.equal(alt.rules['Long entry'].items[0].b,5)
 assert.equal(alt.rules['Long exit'].items[0].b,20)
 assert.equal(alt.cooldown,1)
 assert.equal(base.cooldown,4)
 assert.throws(()=>transfer(base,{minutes:1440,target:2},true))
 assert.throws(()=>transfer(base,{minutes:43200,target:2},true))
})
test('candidate replay uses exactly the time boundaries of the joint grid',()=>{
 const compared=search(job)
 const replay=search({...job,inspect:true,variant:{minutes:1440,target:2}})
 assert.deepEqual(replay.dates,compared.dates)
 assert.equal(replay.results[0].validation.ret,compared.results[0].validation.ret)
 assert(replay.results[0].validation.detail.groups.Regime)
})

test('walk freezes before each replay and adjusts for submitted attempts',()=>{
 const a=search({...job,prior:20})
 assert.equal(a.results[0].validation.evidence.family,32)
 assert(a.walk[1])
 for(const f of a.walk.filter(Boolean))assert(f.frozen<=f.from&&f.to<=holdout)
 const other=rows.map((x,i)=>i<730?x:{...x,h:160,l:40})
 const b=search({...job,rows:other})
 assert.equal(a.walk[0]?.target,b.walk[0]?.target)
 assert.equal(a.walk[0]?.minutes,b.walk[0]?.minutes)
})

test('firm replays never consume the excluded final slice or mutate scores from later returns',async()=>{
 const {rules}=await import('../assets/firms.mjs')
 const reference=rules('Lucid','LucidFlex',50000,'Evaluation','40% · DLL off')
 const a=search({...job,reference})
 const b=search({...job,reference,rows:rows.map((x,i)=>i<1095?x:{...x,h:200,l:30})})
 assert(a.results[0].validation.screen)
 const frozen=x=>x.results.map(t=>[t.inner,t.score,t.selected])
 assert.deepEqual(frozen(a),frozen(b))
 assert(a.results.every(t=>!t.validation||t.validation.to<=holdout))
})
