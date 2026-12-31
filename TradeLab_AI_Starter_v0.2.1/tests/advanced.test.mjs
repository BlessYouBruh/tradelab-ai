// Synthetic prices, trades, liquidity and calendars only. No exchange fixtures.
import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,simulate} from '../assets/simulator.mjs'
import {merge,reconstruct} from '../assets/tape.mjs'
import {standard,grid,plan,diagnostics,riskPath,monte,experiment,neighbors} from '../assets/quant.mjs'
import {contract,simulateContract,settle,levels,futuresHistory,allowed} from '../assets/futures.mjs'
const synthetic=Array.from({length:800},(_,i)=>{
  const o=100+Math.sin(i/4)*8,c=100+Math.sin((i+1)/4)*8
  return {t:Date.UTC(2021,0,i+1),o,c,h:Math.max(o,c)+1,l:Math.min(o,c)-1,v:2}
})
const p={...defaults,symbol:'Synthetic'}
test('out of order and duplicate events, adjacent empty versus missing and retention',()=>{
  const x=(id,t,price)=>({id,t,price,quantity:1})
  const trades=merge([x(1,100,10)],[x(4,5000,13),x(1,100,10),x(2,300,9),x(3,3000,11),x(7,9000,15)],20,0)
  const {bars,empty,unseen,breaks}=reconstruct(trades,-1,9500)
  assert.deepEqual(bars[0],{t:0,o:10,h:10,l:9,c:9,v:2,partial:'observed'})
  assert.equal(bars.at(-1).partial,true)
  assert.deepEqual([empty,unseen,breaks],[3,3,1])
  assert.equal(reconstruct(trades,-5,10000).bars[0].v,3)
  assert.equal(reconstruct(trades,-15,10000).bars.length,1)
  assert.equal(merge(trades,[],2,0)[0].id,4)
  assert.equal(merge(trades,[],20,6000).length,1)
})
const base={side:1,qty:2,slip:1,entry:5000,exit:5002,commission:50,exchange:30,broker:20}
test('two contracts, eight ticks less two ticks slippage and four $1 sides',()=>{
  for(const [root,net] of Object.entries({NQ:5600,ES:14600,MNQ:200,MES:1100})){
    const c=contract(root,'H27')
    assert.equal(settle(c,{...base,id:c.id}).net,net)
    assert.equal(settle(c,{...base,id:c.id,side:-1,exit:4998}).net,net)
    for(const bad of [{qty:1.5},{exit:5000.01},{id:'ES1!'}])assert.throws(()=>settle(c,{...base,id:c.id,...bad}))
  }
})
test('exact stop risk in cents, points and ticks',()=>{
  const c=contract('NQ','H27')
  for(const [mode,stop] of [['Points',2],['USD',8000],['Ticks',8]]){
    assert.deepEqual(levels(c,{...base,mode,stop,target:12}),{stop:4998.25,target:5003.25,risk:8000})
  }
})
test('unsupported sessions, continuous proxy rejection, flat roll and expiry',async()=>{
  const c=contract('ES','H27'),t=Date.parse('2027-03-15T15:00Z')
  const sessions=[[t,t+600000]]
  assert(!allowed(c,t,[]))
  assert(!allowed(c,Date.parse('2027-03-19T14:00Z'),[[0,Infinity]]))
  assert(!allowed(c,Date.parse('2027-03-15T21:30Z'),[[0,Infinity]]))
  const data={kind:'individual',adjusted:false,id:c.id,sessions,bars:[5000,5001].map((o,i)=>({id:c.id,t:t+i*60000,o,c:o,h:o,l:o}))}
  const x={...base,id:c.id,stop:10,target:20,rollAt:t+60000}
  assert.equal(simulateContract(c,data,x).net,4600)
  assert.equal(simulateContract(c,data,x).reason,'Roll flat')
  assert.throws(()=>simulateContract(c,{...data,adjusted:true},x))
  await assert.rejects(futuresHistory(null,c,{}))
})
test('risk path, shuffle invariance, deterministic block and independent resampling',()=>{
  assert.deepEqual(riskPath([10,-11,-11,22],{...standard,balance:100}),{balance:110,dd:20,longest:2,under:2,failed:true,target:true})
  const x=[2,4,-8,7,-5,1]
  for(const method of ['Shuffle','Blocks','Bootstrap']){
    const c={...standard,method,count:50,block:2}
    const m=monte(x,c)
    assert.deepEqual(m,monte(x,c))
    if(method==='Shuffle')assert(m.dist.balance.every(v=>v===10001))
    assert.equal(m.ci,null)
  }
})
test('statistical edge cases, undefined ratios and sampling limits',()=>{
  const d=diagnostics([],[100,100],100)
  assert.equal(d.expectancy,null);assert.equal(d.ratio,null);assert.equal(d.drawRatio,null)
  assert.equal(monte([],standard),null)
  assert.equal(diagnostics([10,-5,12],[100,110,105],100).top,100)
})
test('sweep bounds, multiple candidate records and fixed embargo',()=>{
  assert.equal(grid(p,standard).length,9)
  assert.deepEqual(grid(p,standard)[4],{stop:2,target:2})
  assert.deepEqual(neighbors(2,3),[5,1])
  assert.throws(()=>plan(800,{...standard,steps:4}))
  assert.throws(()=>plan(800,{...standard,budget:1000}))
  for(const window of ['Rolling','Expanding']){
    const {windows}=plan(800,{...standard,window})
    assert(windows.every(w=>w.cut+1===w.start&&w.stop<=800))
    assert.equal(windows[1].from,window==='Rolling'?60:0)
  }
})
test('later observations cannot change the first selected region or any training metric',()=>{
  const c={...standard,count:100}
  const a=experiment(synthetic,p,c,p)
  const rows=synthetic.map((b,i)=>i<180?b:{...b,h:b.h*2})
  const b=experiment(rows,p,c)
  assert.deepEqual(a.segments[0].train,b.segments[0].train)
  assert.equal(a.segments[0].pick,b.segments[0].pick)
  assert(a.segments.every(w=>w.train.length===9&&w.baseline.ret===w.alternative.ret))
  assert.equal(a.sweep.length,9)
  assert.equal(a.stress.length,9)
})
test('delay, skip and gap stress apply to executable prices only',()=>{
  const rows=[100,100,90,90].map((o,i)=>({o,h:o,l:o,c:o,t:i*86400000}))
  const sim=shock=>simulate(rows,{...p,fee:0,slip:0,sizing:'Fixed units',size:1},0,4,[i=>i===0,()=>false,()=>false,()=>false,()=>true],[],shock)
  assert.equal(sim({delay:1}).trades[0].price,90)
  assert.equal(sim({skip:1}).trades.length,0)
  assert(Math.abs(sim({gap:.01}).trades[0].pnl+10.9)<1e-8)
})

test('family threshold shrinks monotonically with candidate count',async()=>{
  const {familyLimit}=await import('../assets/quant.mjs')
  assert.equal(familyLimit(10),.005)
  assert(familyLimit(18)<familyLimit(9))
  assert.throws(()=>familyLimit(0))
})
