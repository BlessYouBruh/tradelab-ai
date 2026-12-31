import test from 'node:test'
import assert from 'node:assert/strict'
import {blockTest,monitor,defaults,review,stats,transition,breakdown} from '../assets/health.mjs'
import {classify,fresh,liveRegime,missingSessionBars} from '../assets/regimes.mjs'
import {strategy,templates} from '../assets/guided.mjs'
const day=86400000
const trades=values=>values.map((pnl,i)=>({pnl,cost:2,exit:(i+1)*day,signal:i,side:i%2?'Short':'Long',session:'Tokyo'}))
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const base=trades(repeat(120,i=>i%2?4:-2))
const candles=(n,d=1)=>repeat(n,i=>({t:Date.UTC(2020,0,i+1),o:900+i*d,c:900+(i+1)*d,h:901+(i+1)*d+.5,l:899+i*d-.5,v:100}))
test('closed P&L, costs, undefined ratios and rolling trade/time windows',()=>{
  const a=stats(trades([10,-5,-10,5]),100,30*day)
  assert.equal(a.avg,0);assert.equal(a.win,50);assert.equal(a.pf,1)
  assert.equal(a.longest,2);assert.equal(a.cost,8);assert.equal(a.frequency,4)
  assert.equal(a.dd,1500/110);assert.equal(a.ratio,0)
  assert.equal(stats([],100).avg,null);assert.equal(stats(trades([1,1]),100).pf,null)
  assert.equal(stats(trades([2,2]),100).ratio,null)
  const list=trades(repeat(50,i=>i))
  for(const unit of ['Days','Trades']){
    const r=monitor(base,list,10000,0,50*day,{...defaults,unit})
    assert.equal(r.current.n,40);assert.equal(r.current.avg,29.5)
    assert.equal(r.rolling.at(-1).avg,29.5)
  }
})
test('block signs, ties, minimum observations and repeated testing limits',()=>{
  const loss=trades(Array(40).fill(-2))
  const a=blockTest(base,loss,defaults,1)
  assert.equal(a.n,10);assert.equal(a.p,1/1024);assert.equal(a.limit,.025)
  assert.equal(blockTest(base,base,defaults,1).p,1)
  assert(blockTest(base,loss,{...defaults,comparisons:4},2).limit<a.limit/4)
  assert.equal(monitor(base,loss.slice(0,12),100,0,12*day,defaults).level,1)
  assert.equal(monitor(base,loss,100,0,40*day,{...defaults,block:8}).level,2)
})
test('known deterioration, warning delay, conservative recovery and suspension',()=>{
  const bad=trades(Array(120).fill(-3))
  const r=monitor(base,bad,10000,0,120*day,defaults)
  assert.deepEqual(r.events.map(x=>x.level),[3,4,5])
  assert.equal(r.events[0].to,40*day)
  assert.equal(transition(r.events[2],'clear').level,5)
  let s=transition(r.events[1],'clear')
  assert.equal(s.level,4)
  assert.equal(transition(s,'clear').level,6)
  const temporary=structuredClone(base)
  for(const b of temporary.slice(4,12))b.pnl=-10
  assert.equal(monitor(base,temporary,10000,0,120*day,defaults).level,2)
})
test('controlled stable and independent null sequences',()=>{
  assert.equal(monitor(base,base,10000,0,120*day,defaults).level,2)
  let seed=17
  const draw=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5)*10
  let flags=0
  for(let i=0;i<500;i++){
    const r=monitor(trades(repeat(120,draw)),trades(repeat(120,draw)),10000,0,120*day,{...defaults,comparisons:2})
    if(r.events.some(x=>x.level>=3))flags++
  }
  console.log('Synthetic null alerts',flags,'of 500 three-window histories')
  assert(flags<30)
})
test('regime thresholds use strictly earlier volatility and closed higher bars',()=>{
  const up=candles(300),down=candles(300,-1)
  assert.equal(classify(up,1440)[74].trend,'Unknown')
  assert.equal(classify(up,1440).at(-1).trend,'Bullish trend')
  assert.equal(classify(down,1440).at(-1).trend,'Bearish trend')
  const flat=candles(200,0)
  assert.equal(classify(flat,1440).at(-1).trend,'Sideways')
  const initial=classify(up.slice(0,200),1440)
  up[200].h*=5;up[200].v*=5
  const changed=classify(up,1440)
  assert.deepEqual(changed.slice(0,200),initial)
  assert(changed[200].labels.includes('Expanding volatility'))
  assert(changed[200].labels.includes('High volatility'))
  assert(changed[200].labels.includes('Elevated volume'))
})
test('grouping uses the signal, never the exit, with separate overlapping groups',()=>{
  const groups=breakdown(trades([5,-2,1,-4]),new Map([[0,{labels:['Bullish trend','Low volatility']}],[1,{labels:['Bullish trend']}]]),100,2)
  const pick=k=>groups.find(x=>x.key===k)
  assert.equal(pick('Bullish trend').avg,1.5)
  assert.equal(pick('Long').avg,3);assert.equal(pick('Short').avg,-3)
  assert.equal(pick('Tokyo').cost,8);assert.equal(pick('Low volatility').reading,'Small sample')
})
test('confirmed live data gates, bounded redraws, disconnect and closure schedules',()=>{
  const rows=candles(720),now=rows.at(-1).t+day
  assert(fresh(rows,1440,now,'Live',true))
  for(const args of [[now,'Stale',true],[now,'Disconnected',true],[now,'Live',false],[now+day,'Live',true],[now-1,'Live',true]])
    assert.equal(fresh(rows,1440,...args),false)
  assert(!fresh(rows.slice(0,20).concat(rows.slice(21)),1440,now,'Live',true))
  const next=liveRegime(),a=next(rows,1440,now,'Live',true)
  const t=performance.now()
  for(let i=0;i<10000;i++)assert.equal(next(rows,1440,now+i,'Live',true),a)
  console.log('10,000 cached regime refreshes ms',performance.now()-t)
  assert.equal(next(rows,1440,now,'Stale',true).trend,'Unknown')
  const schedule=[[0,3600000],[day*3,day*3+3600000]]
  assert.equal(missingSessionBars([{t:0},{t:day*3}],60,schedule),0)
  assert.equal(missingSessionBars([{t:0}],60,schedule),1)
})
test('historical review isolates strategy, baseline and untouched final dates',()=>{
  const p=strategy({...templates.Trend,name:'Frozen',symbol:'Synthetic',minutes:1440,capital:10000,size:1,stop:2,reward:2})
  const rows=candles(400),snapshot=structuredClone(p)
  const args={rows,total:500,p,config:defaults}
  const result=review(args)
  const later=structuredClone(rows)
  for(const b of later.slice(300))b.h+=300
  assert.deepEqual(review({...args,rows:later}).baseline,result.baseline)
  assert.deepEqual(p,snapshot)
  assert.throws(()=>review({...args,rows:candles(500)}))
  assert.throws(()=>review({...args,p:{...p,market:'Futures'}}))
  assert.equal(result.finish,rows.at(-1).t+day)
  assert.equal(result.paper,null)
})
