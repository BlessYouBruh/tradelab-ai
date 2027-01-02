import test from 'node:test'
import assert from 'node:assert/strict'
import {freezeModel} from '../assets/benchmark18.mjs'
import {fixtureCollector} from './support/forward19.mjs'
import {syncFixture} from '../assets/supply.mjs'

const minute=60000,start=Date.parse('2027-01-04T14:30Z')
const bar=i=>({source:'generated-fixture',contract:'MNQH27',final:true,t:start+i*minute,o:100+i,c:101+i,h:101+i,l:100+i,v:5})
const days=Array.from({length:30},(_,j)=>Array.from({length:60},(_,i)=>({...bar(i),t:start-(60-j)*86400000+i*minute})))
const freeze=()=>freezeModel(days,20,{digest:'fixture',root:'MNQ',key:'MNQZ26'},start-10000)
test('fixed development weights never use later labels or future outcomes',()=>{
 const original=freeze()
 const changed=days[20][34]
 changed.c+=100
 assert.deepEqual(freeze(),original)
 changed.c-=100
 assert.equal(original.horizons[0].base,21/22)
 assert.equal(freezeModel(days,20,{digest:'fixture'},1),null)
})
test('fixture-only chronological collector locks forecasts then scores exact closes',()=>{
 let now=start
 const model=freeze(),book=fixtureCollector(model,'H27',()=>now)
 model.horizons[0].states.rising=0
 for(let i=0;i<60;i++){
  now=bar(i).t+minute
  book.receive(bar(i))
  if(i===28)assert.equal(book.ledger().length,0)
  if(i===29){
   const r=book.ledger()
   assert.equal(r.length,3);assert.equal(r[0].pred,true);assert.equal(r[0].y,undefined)
   assert.equal(r[0].issued,start+30*minute)
   r[0].p=0
  }
  if(i===34){assert.equal(book.summary(5).n,1);assert.equal(book.summary(15).n,0)}
 }
 for(const h of [5,15,30]){
  const result=book.summary(h)
  assert.equal(result.independent,0);assert.equal(result.enabled,false)
  assert.ok(Math.abs(result.brier-(8/22/28)**2)<1e-12)
  assert.ok(Math.abs(result.baseline-(1/22)**2)<1e-12)
  assert.equal(result.blockDelta,null)
 }
})
test('fail closed on wrong expiry, delayed, stale, malformed, gapped or duplicate events',()=>{
 let now=start+minute
 const b=fixtureCollector(freeze(),'H27',()=>now)
 for(const changes of [{contract:'MNQM27'},{source:'live'},{final:false},{secret:'x'},{o:100.1},{v:0}])assert.throws(()=>b.receive({...bar(0),...changes}))
 b.receive(bar(0))
 assert.throws(()=>b.receive(bar(0)))
 now+=2*minute
 assert.throws(()=>b.receive(bar(1)))
 assert.throws(()=>b.receive(bar(2)))
 assert.equal(b.ledger().length,0)
})
test('calendar-scoped repair survives interruption without advancing gaps or pooling expiries',async()=>{
 const store=new Map(),t=Date.UTC(2026,11,1),raw=(i,ticker='MNQZ26')=>({ticker,window_start:(t+i*minute)+'000000',open:1,high:2,low:1,close:2,volume:1})
 let clock=t+10*minute
 const job=(fn,id='MNQZ26')=>syncFixture({provider:'massive',scope:'isolated',id,start:t,end:t+8*minute,expected:[t+minute],expiresAt:t+20*minute,store,read:Object.assign(fn,{fixture:true}),now:()=>clock,gate:()=>0})
 assert.deepEqual((await job(()=>({status:200,rows:[raw(0),raw(7)]}))).unresolved,[t+minute])
 let calls=0
 await assert.rejects(job(()=>++calls===1?{status:200,rows:[raw(1)]}:{status:429}),/Rate limited/)
 assert.equal([...store.values()][0].until,t+8*minute)
 assert.equal((await job(()=>({status:200,rows:[raw(7)]}))).rows.length,3)
 await job(()=>({status:200,rows:[raw(1,'MNQH27')]}),'MNQH27')
 assert.equal(store.size,2)
 clock+=11*minute
 await assert.rejects(job(()=>assert.fail()),/Retention expired/)
 assert.equal(store.size,1)
})
