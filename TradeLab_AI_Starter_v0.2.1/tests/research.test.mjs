// All market fixtures and paths in this suite are synthetic.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {normalize,cached,key,history,monitor,freshness} from '../assets/market.mjs'
const symbol='BTC/USD', day=86400000
const fixture=(...days)=>({error:[],result:{XXBTZUSD:days.map(d=>[d*86400,'10','12','8','11','10','5',1])}})
const parse=p=>normalize(p,symbol,1440)
test('synthetic OHLC UTC, gaps and forming candle',()=>{
  assert.deepEqual(parse(fixture(1,3)),{bars:[{t:day,o:10,h:12,l:8,c:11,v:5}],missing:1})
  assert.throws(()=>parse(fixture(1,1)),/Duplicate/)
  const p=fixture(1,2)
  p.result.XXBTZUSD[0][2]='9'
  assert.throws(()=>parse(p),/Invalid/)
})
test('cache separated by interval, symbol and revalidated',()=>{
  const storage={getItem:k=>k===key(symbol,1440)?JSON.stringify({at:day*4,payload:fixture(1,2)}):null}
  assert.equal(cached(storage,symbol,1440).bars.length,1)
  assert.throws(()=>cached(storage,symbol,60))
  assert.throws(()=>cached(storage,'ETH/USD',1440))
})
test('network error then rate limit obeys retry delay',async t=>{
  t.mock.timers.enable({apis:['Date'],now:10*day})
  let n=0
  const result=await history(symbol,1440,new AbortController().signal,()=>{},async()=>{
    if(++n===1)throw Error('offline')
    if(n===2)return new Response('',{status:429,headers:{'Retry-After':'8'}})
    return Response.json(fixture(1,2))
  },async ms=>t.mock.timers.tick(ms))
  assert.equal(Date.now(),day*10+10000)
  assert.equal(result.bars.length,1)
})
test('staleness, duplicate trade, heartbeat timeout, reconnect and cleanup',t=>{
  t.mock.timers.enable({apis:['Date','setInterval','setTimeout'],now:day})
  let ws,state,count=0
  class Socket{constructor(){ws=this;count++} close(){}}
  const stop=monitor(symbol,s=>state=s,Socket)
  const send=x=>ws.onmessage({data:JSON.stringify(x)})
  send({method:'subscribe',success:true,result:{channel:'trade'}})
  for(const price of [1,2])send({channel:'trade',type:'update',data:[{symbol,price,trade_id:1,timestamp:new Date(day).toISOString()}]})
  t.mock.timers.tick(6000)
  assert.equal(state.last.price,1)
  assert.equal(state.status,'Delayed')
  assert.equal(freshness('Connected',day,day+31000),'Stale')
  t.mock.timers.tick(7000)
  assert.match(state.status,/Disconnected/)
  t.mock.timers.tick(5000)
  assert.equal(count,2)
  stop()
  t.mock.timers.tick(90000)
  assert.equal(count,2)
})
const ctx=vm.createContext({window:{},document:{getElementById:()=>({addEventListener(){}})}})
const run=code=>vm.runInContext(code,ctx)
run(readFileSync(new URL('../assets/engine.js',import.meta.url),'utf8').replace('};draw([]);','};'))
test('CSV normalization and malformed rows',()=>{
  assert.equal(ctx.dateval('2024-01-01 00:00:00'),1704067200000)
  assert.equal(ctx.dateval('1704067200000000'),1704067200000)
  assert.throws(()=>ctx.parse('timestamp,open,high,low,close\n20240101,1,1,1,3'),/invalid/)
})
test('next open, both fees and slippage, no trades',()=>{
  run('data=[10,100,125].map((o,i)=>({o,t:i*86400000,c:o,l:o,h:o}))')
  const sim=sig=>ctx.sim(0,3,{sig,reg:[]},{capital:1000,risk:1,fee:.01,slip:.02})
  const r=sim([1,-1,0])
  assert.equal(r.trades[0].entry,new Date(day).toISOString())
  assert.ok(Math.abs(r.ret-(125*.98*.99/(100*1.02*1.01)-1))<1e-10)
  assert.equal(sim([0,0,1]).ret,0)
})
test('prop equality, reset, floating low, trailing floor, target',()=>{
  const bar=(d,balance,low)=>({t:d*day,balance,low,opened:true,flat:true})
  const result=(bars,options={})=>ctx.evaluateProp(bars,100,{daily:5,max:10,target:10,min:1,offset:0,...options}).verdict
  assert.match(result([bar(1,112,95)]),/LOSS/)
  assert.match(result([bar(1,112,99)]),/TARGET REACHED/)
  assert.match(result([bar(1,104,100),bar(2,104,99)]),/LOSS/)
  assert.match(result([bar(1,104,100),bar(2,104,94)],{daily:20,mode:'trail'}),/LOSS/)
  assert.match(result([bar(1,100,90)],{daily:20}),/LOSS/)
})
