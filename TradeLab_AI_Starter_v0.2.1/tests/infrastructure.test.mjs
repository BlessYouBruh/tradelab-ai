import test from 'node:test'
import assert from 'node:assert/strict'
import {aggregate,sampleClock} from '../assets/market.mjs'
import {windows,validate,bounds} from '../assets/database.mjs'
import {start} from '../launcher.mjs'
import {createServer} from 'node:http'
import {once} from 'node:events'
const hour=3600000
test('synthetic trade aggregation, volume, rollover and late trade rejection',()=>{
  let bar
  for(const price of [2,5,1,4])bar=aggregate(bar,{price,quantity:0.5,t:hour+2},hour)
  assert.deepEqual(bar,{t:hour,o:2,h:5,l:1,c:4,v:2})
  assert.equal(aggregate(bar,{price:1,quantity:1,t:0},hour),bar)
  assert.equal(aggregate(bar,{price:9,quantity:3,t:hour*2},hour).o,9)
})
test('synthetic device behind exchange, round-trip and invalid samples',()=>{
  const iso=t=>new Date(t).toISOString()
  assert.deepEqual(sampleClock(1000,1100,iso(1250),iso(1250)),{offset:200,roundTrip:100})
  assert.equal(sampleClock(1000,900,iso(1250),iso(1250)),undefined)
})
test('synthetic missing pages, cancellation restart and upper bound',()=>{
  assert.deepEqual(windows([],1,2001,1),[[1,1000],[1001,2000],[2001,2001]])
  assert.deepEqual(windows([{t:1},{t:3}],1,5,1),[[2,2],[4,5]])
  assert.deepEqual(windows([{t:1},{t:2}],1,2,1),[])
  assert.throws(()=>bounds({minutes:60},'2022-01-01','2021-01-01'))
})
test('synthetic malformed, duplicate and forming bars rejected',()=>{
  const row={t:hour,o:2,h:3,l:1,c:2,v:1}
  for(const bad of [{v:-1},{h:1},{t:Date.now()},{c:NaN}])assert.throws(()=>validate([{...row,...bad}],hour))
  assert.throws(()=>validate([row,row],hour))
})
test('launcher reuses TradeLab and refuses unrelated service',async()=>{
  const server=await start(0)
  try{assert.equal(await start(server.address().port),null)}finally{server.close()}
  const foreign=createServer((req,res)=>res.end('unrelated')).listen(0,'127.0.0.1')
  await once(foreign,'listening')
  try{await assert.rejects(start(foreign.address().port),/Port in use/)}finally{foreign.close()}
})
