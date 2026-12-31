import {validate,defaults} from '../assets/simulator.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {account,profile,challenges} from '../assets/challenge.mjs'
import {templates,strategy,suggestions} from '../assets/guided.mjs'
import {active,lifecycle,sizeTrade} from '../assets/risk.mjs'
import {parseTrades} from '../assets/preload.mjs'
import {merge,reconstruct} from '../assets/tape.mjs'

const day=86400000
const bar=(i=1,eq=10000,extra={})=>({t:i*day,next:(i+1)*day,opening:10000,eq,low:eq,high:eq,balance:eq,active:true,flat:true,opened:true,qty:1,...extra})
const check=patch=>account({...profile,...patch})
test('floating equality breaches, exits with unknown ordering remain uncertain',()=>{
  assert.equal(check()(bar(1,10000,{low:9500})).state,'Failed')
  assert.equal(check()(bar(1,10000,{low:9500,uncertain:true})).state,'Uncertain')
  assert.equal(check()(bar(1,10000,{ambiguous:true})).state,'Uncertain')
  assert.equal(check({reset:'17:00',zone:'America/New_York'})(bar()).state,'Uncertain')
  assert.match(check({max:1})(bar(1,10000,{qty:2})).reason,/Quantity/)
  assert.match(check({open:'09:00',close:'17:00'})(bar()).reason,/hours/)
})
test('reset updates balance and trailing limits lock at initial capital',()=>{
  const daily=check()
  daily(bar(1,10400))
  assert.match(daily(bar(2,9900)).reason,/Daily/)
  for(const lock of [false,true]){
    const eod=check({daily:50,model:'End of day',lock})
    eod(bar(1,11500))
    assert.equal(eod(bar(2,10200,{opening:11500})).state,lock?'Incomplete':'Failed')
  }
  const live=check({daily:50,model:'Intraday'})
  assert.equal(live(bar(1,10900,{high:11100})).state,'Uncertain')
})
test('spot feeds cannot supply historical futures prices',()=>{
  assert.throws(()=>validate({...defaults,symbol:'BTC/USD',market:'Futures',specified:true}),/spot only/)
})
test('an extreme after a possible exit cannot prove a later trailing breach',()=>{
  const live=check({daily:50,model:'Intraday'})
  assert.equal(live(bar(1,10200,{high:10800,uncertain:true})).state,'Incomplete')
  assert.equal(live(bar(2,9700,{opening:10200})).state,'Uncertain')
})
test('minimum entry days and largest day consistency',()=>{
  const f=check({consistency:60})
  assert.equal(f(bar(1,10800)).state,'Incomplete')
  assert.equal(f(bar(2,10900,{opening:10800})).state,'Incomplete')
  assert.equal(f(bar(3,11400,{opening:10900})).state,'Passed')
})
test('two independent phases with actual rising candle fills',()=>{
  const p=strategy({...templates.Trend,name:'Example',symbol:'Synthetic',minutes:1440,capital:10000,size:1,stop:2,reward:2})
  const rows=Array.from({length:400},(_,i)=>({t:day*(i+1),o:100+i,h:101+i,l:100+i,c:101+i,v:1}))
  const runs=challenges(rows,p,{...profile,days:1,target:1,second:1})
  assert(runs.some(x=>x.phase===2&&x.state==='Passed'&&x.elapsed>10))
  const original=structuredClone(p)
  suggestions(p,{validation:{cost:1,ret:-1},stats:{n:40,dd:11}})
  assert.deepEqual(original,p)
})
test('dated NQ contracts and exact sizing inclusive of execution costs',()=>{
  const now=Date.parse('2026-12-31T15:00Z')
  assert.equal(active(now),'H27')
  assert.equal(lifecycle('Z26',now),'Expired')
  const x={root:'NQ',month:'H27',budget:428,capital:10000,direction:1,entry:20000,stop:19990,target:20020,fees:'2.00',slip:1}
  assert.deepEqual(sizeTrade(x,now),{qty:2,loss:42800,profit:77200,cost:2800,stop:40,target:80,id:'NQH27'})
  for(const patch of [{month:'Z26'},{budget:'213.99'},{fees:'1.005'},{slip:.5}])assert.throws(()=>sizeTrade({...x,...patch},now))
})
test('buffered stream overlaps Kraken REST without duplicating volume',()=>{
  const rows=parseTrades({result:{XXBTZUSD:[[1,2,10,'b','m','',1],[2,4,11,'b','m','',2]]}},'BTC/USD')
  const tape=merge([rows[1],{...rows[1],id:3,t:11500}],rows,100,0)
  assert.equal(tape.length,3)
  assert.equal(reconstruct(tape,-1,11900).bars.at(-1).v,8)
  assert.throws(()=>parseTrades({result:{XXBTZUSD:[[1,2,10]]}},'BTC/USD'))
})
