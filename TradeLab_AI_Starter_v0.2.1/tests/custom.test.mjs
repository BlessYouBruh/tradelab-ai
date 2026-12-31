// All rows, orders and ticks in this file are synthetic.
import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,simulate,validate,run} from '../assets/simulator.mjs'
import {session,leaf,aligned,series,compile} from '../assets/rules.mjs'
import {roll,bucket,end} from '../assets/frames.mjs'
const day=86400000
const p={...defaults,symbol:'Synthetic',sizing:'Fixed units',size:2,fee:0,slip:0,stop:5,target:2,daily:100,drawdown:100}
const bars=xs=>xs.map(([o,h=o,l=o,c=o],i)=>({t:(i+1)*day,o,h,l,c,v:1}))
const trade=(xs,changes={},dir=1,exit=false)=>{
  const rows=bars([[80],...xs])
  return simulate(rows,{...p,...changes},0,rows.length,[i=>!i&&dir===1,i=>!i&&dir===-1,()=>exit,()=>exit,()=>true],rows.map(()=>2)).trades[0]
}
test('long and short next-open fills and market rule exits',()=>{
  assert.equal(trade([[100],[104]],{},1,true).pnl,8)
  assert.equal(trade([[100],[96]],{market:'Margin'},-1,true).pnl,8)
  assert.equal(trade([[100],[96]],{},1,true).pnl,-8)
})
test('gap stop at open, favorable gap capped, ambiguity worst first',()=>{
  assert.equal(trade([[100],[88]]).pnl,-24)
  assert.equal(trade([[100],[118]]).pnl,20)
  const x=trade([[100,111,94],[100]])
  assert.equal(x.pnl,-10)
  assert(x.ambiguous)
  const short=trade([[100,107,89],[100]],{market:'CFD'},-1)
  assert.equal(short.pnl,-10)
  assert(short.ambiguous)
})
test('round trip commission spread and slippage',()=>{
  const x=trade([[100],[100]],{fee:1,spread:1,slip:.5})
  assert.equal(x.price,101)
  assert.equal(x.exitPrice,99)
  assert.equal(x.pnl,-8)
  assert.equal(x.cost,8)
})
test('fixed and equity budgets, lot rounding, ATR risk and annual carry',()=>{
  assert.equal(trade([[100],[95]],{size:51,sizing:'Fixed money',lot:1}).qty,10)
  assert.equal(trade([[100],[95]],{size:1,sizing:'Equity %'}).qty,20)
  assert.equal(trade([[100],[105]],{stopMode:'ATR',stop:1,targetMode:'ATR',target:2}).pnl,8)
  assert.equal(trade([[100],[100]],{carry:36.5},1,true).pnl,-.2)
})
test('trailing and break even take effect next bar only',()=>{
  assert.equal(trade([[100,106,96,105],[104,105,100]],{trail:5}).exitPrice,106*.95)
  assert.equal(trade([[100,106,96,105],[104,105,99]],{even:1}).exitPrice,100)
})
test('prevent spot shorts and contradictory or empty rules',()=>{
  assert.throws(()=>validate({...p,rules:{'Short entry':leaf()}}),/Spot/)
  assert.throws(()=>validate({...p,rules:{'Long entry':{join:'AND',items:[leaf(),{...leaf(),op:'<'}]}}}),/Conflicting/)
  assert.throws(()=>validate({...p,rules:{'Long entry':{join:'OR',items:[]}}}))
})
test('multi-timeframe alignment and no missing-bar synthesis',()=>{
  const rows=Array.from({length:6},(_,i)=>({t:i*60000,o:1,h:3,l:1,c:i,v:2}))
  const higher=roll(rows,1,3)
  assert.deepEqual(aligned(rows,1,higher,3),[-1,-1,0,0,0,1])
  assert.equal(higher[0].v,6)
  assert.equal(roll(rows.slice(1),1,3).length,1)
  assert.equal(end(Date.UTC(2024,1,1),43200),Date.UTC(2024,2,1))
  assert.equal(bucket(59999,-15),45000)
  assert.equal(bucket(60000,-15),60000)
})
test('nested rules, previous extremes, signal crossover and unseen partition',()=>{
  const rows=bars(Array.from({length:300},(_,i)=>[100+i]))
  const condition={...leaf(),right:'Previous high',b:2}
  const rules={'Long entry':{join:'OR',items:[{join:'AND',items:[condition,leaf()]}]}}
  assert.equal(compile(rows,{...p,rules},180).signals[0](20),true)
  assert.equal(series(rows,'Previous high',2)[2],101)
  const x={...leaf(),op:'crosses above',right:'Number',value:130}
  assert.equal(compile(rows,{...p,rules:{'Long entry':x}},180).signals[0](31),true)
  assert.equal(run(rows.slice(0,240),p,false,300).parts.length,2)
  assert.throws(()=>run(rows,p,false,300))
  assert.throws(()=>run(rows,{...p,rules:{'Long entry':{...leaf(),frame:43200}}},true,300),/Insufficient/)
})
test('New York DST and London overlap',()=>{
  const config={...p,zone:'America/New_York',start:'09:00',finish:'10:00'}
  assert(!session(Date.parse('2025-03-07T13:30Z'),config))
  assert(session(Date.parse('2025-03-10T13:30Z'),config))
  assert(!session(Date.parse('2025-11-03T13:30Z'),config))
  assert(session(Date.parse('2025-03-10T13:30Z'),{...config,zone:'Europe/London',session:'Overlap',start:'08:00',finish:'17:00'}))
})
test('position caps, UTC daily limits and streak halt',()=>{
  const rows=bars([[100],[100],[100],[100],[100]])
  const simulateAll=(opts,series=rows)=>simulate(series,{...p,...opts},0,series.length,[()=>true,()=>false,()=>false,()=>false,()=>true],[])
  assert.equal(simulateAll({positions:2}).trades.length,2)
  assert.equal(simulateAll({positions:2,perDay:1},rows.map((b,i)=>({...b,t:day+i*60000}))).trades.length,1)
  assert(simulateAll({streak:1},bars([[100],[100,100,94],[100],[100]])).halt)
})

test('synthetic indicator warmup, bands, MACD, candles and Wilder averages',()=>{
  const rows=bars(Array.from({length:40},(_,i)=>[i+1,i+3,i+1,i+2]))
  const latest=(type,n=3)=>series(rows,type,n).at(-1)
  assert.equal(latest('SMA'),40)
  assert.equal(latest('EMA'),40)
  assert.equal(latest('RSI'),100)
  assert(Math.abs(latest('ATR')-2)<1e-10)
  assert.equal(latest('MACD'),7)
  assert.equal(latest('Signal'),7)
  assert(Math.abs(latest('Upper band')-40-2*Math.sqrt(2/3))<1e-9)
  assert.equal(latest('Body'),1)
  assert.equal(latest('Upper wick'),1)
  assert.equal(latest('Lower wick'),0)
  assert.equal(latest('Volume'),1)
})
test('synthetic daily pause resets while peak-based halt persists',()=>{
  const rows=bars([[100],[100,100,94],[100],[100],[100]])
  const runRisk=opts=>simulate(rows,{...p,...opts},0,5,[()=>true,()=>false,()=>false,()=>false,()=>true],[])
  assert.equal(runRisk({daily:.05}).trades.length,2)
  assert.equal(runRisk({drawdown:.05}).trades.length,1)
  assert.equal(runRisk({cooldown:2}).trades.length,1)
  assert.equal(runRisk({exposure:1}).trades[0].qty,1)
})
test('synthetic future price changes cannot affect already closed confirmations',()=>{
  const rows=Array.from({length:100},(_,i)=>({t:i*60000,o:100,h:101,l:99,c:100,v:1}))
  const params={...p,minutes:1,rules:{'Long entry':{...leaf(),frame:5,right:'Number',value:102}}}
  const evaluate=()=>compile(rows,params,60).signals[0]
  const before=evaluate()
  rows[54]={...rows[54],c:110,h:112}
  const after=evaluate()
  assert.equal(before(53),after(53))
  assert.equal(after(54),true)
})
