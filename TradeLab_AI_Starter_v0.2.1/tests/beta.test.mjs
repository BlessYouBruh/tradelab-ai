import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stamp} from '../assets/clock.mjs'
import {project} from '../assets/wealth.mjs'
import {encode,decode,verify} from '../assets/backup.mjs'
const t=s=>stamp(Date.parse(s),'America/Toronto')
test('Toronto spring transition skips 02 and preserves UTC instants',()=>{
  assert.equal(t('2026-03-08T06:59:59Z'),'2026-03-08 01:59:59 UTC-05:00')
  assert.equal(t('2026-03-08T07:00Z'),'2026-03-08 03:00:00 UTC-04:00')
})
test('Toronto repeated hour has two distinct offsets',()=>{
  assert.equal(t('2026-11-01T05:30Z'),'2026-11-01 01:30:00 UTC-04:00')
  assert.equal(t('2026-11-01T06:30Z'),'2026-11-01 01:30:00 UTC-05:00')
  assert.equal(stamp(0,'UTC'),'1970-01-01 00:00:00 UTC+00:00')
})
const plan={capital:100,deposit:10,rate:0,vol:0,years:1,target:220,floor:5}
test('monthly deposits and deterministic compound growth',()=>{
  const r=project(plan)
  assert.deepEqual(r.balance,[220,220,220]);assert.equal(r.hits,1000)
  assert.equal(r.ruins,0)
  assert.ok(Math.abs(project({...plan,deposit:0,rate:21}).balance[1]-121)<1e-8)
})
test('losing streaks, stop floor and seeded distributions',()=>{
  const r=project({...plan,deposit:0,rate:-75,floor:90})
  assert.equal(r.ruins,1000);assert.equal(r.hits,0);assert.equal(r.loss[2],1)
  assert.ok(Math.abs(r.draw[1]-(1-.25**(1/12)))<1e-10)
  assert.deepEqual(project({...plan,vol:20}),project({...plan,vol:20}))
  for(const rate of [NaN,Infinity,-100])assert.throws(()=>project({...plan,rate}))
})
const blank=()=>({format:1,build:'1.0.0-beta.1',settings:{},records:{paper:{accounts:[],events:[]},guided:{versions:[],attempts:[],reports:[],health:[],searches:[],outcomes:[]},research:{profiles:[],runs:[],exposure:[]},experiments:{log:[]}}})
test('backup integrity and schema protection',async()=>{
  const b=blank()
  b.settings['tradelab.zone']='UTC'
  const file=await encode(b)
  assert.deepEqual(await decode(file),b)
  await assert.rejects(decode(file.replace('UTC','Asia/Manila')))
  await assert.rejects(decode('{'))
  assert.throws(()=>verify({...b,format:2}))
  assert.throws(()=>verify({...b,settings:{secret:'token'}}))
  b.settings['guide.mode']='{"__proto__":{"admin":true}}'
  assert.throws(()=>verify(b))
  assert.equal({}.admin,undefined)
})
test('duplicate exposure, orphan events and arbitrary strategy code rejected',()=>{
  const b=blank()
  b.records.research.exposure=[{id:'ab',from:0,to:1},{id:'ab',from:0,to:1}]
  assert.throws(()=>verify(b))
  b.records.research.exposure=[]
  b.records.paper.events=[{id:'bad',sequence:0,t:1,account:'unknown'}]
  assert.throws(()=>verify(b))
  b.records.paper.events=[]
  b.records.research.profiles=[{id:'bad',p:'alert(1)'}]
  assert.throws(()=>verify(b))
})
