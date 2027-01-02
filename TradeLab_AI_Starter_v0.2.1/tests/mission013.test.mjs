import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pine} from '../assets/pine.mjs'
import {strategy,templates} from '../assets/guided.mjs'
import {newsWindow} from '../assets/firms.mjs'
import {routes,normalize,discover,describe,pace,syncFixture} from '../assets/supply.mjs'
const from=Date.UTC(2025,0,1),to=Date.UTC(2027,0,1),m=60000
const opt={root:'MNQ',ticks:1,contracts:1,commission:1.25,from,to}
const plan=t=>strategy({...templates[t],name:'Study',symbol:'Synthetic',minutes:60,capital:50000,size:1,stop:1,reward:2})
test('Pine v6 templates include brackets, signal restrictions, dates and costs',()=>{
 for(const t of Object.keys(templates)){
  const code=pine(plan(t),opt)
  for(const phrase of ['//@version=6','table.new(position.top_right','strategy.closedtrades > 0','strategy.entry("L"','strategy.exit("LX"','barstate.isconfirmed','slippage = 1','commission_value = 1.25','time >= '+from,'time_close >= '+to,'syminfo.root != "MNQ"','dist * 2'])assert(code.includes(phrase))
  assert(!code.includes('NaN')&&!code.includes('undefined'))
 }
})
test('short, custom session, confirmed higher frames, ATR, risk sizing and injection rejection',()=>{
 const p=plan('Trend');p.market='Margin';p.rules['Short entry']=p.rules['Long exit']
 p.rules['Short entry'].items[0].frame=240
 p.stopMode='ATR';p.zone='America/Toronto';p.start='09:30';p.finish='15:00'
 p.name='x"\nalert("unsafe")'
 const code=pine(p,{...opt,contracts:0})
 assert.match(code,/request.security.*"240".*\[1\], lookahead = barmerge.lookahead_on/)
 assert.match(code,/strategy.short/);assert.match(code,/0930-1500/)
 assert(code.includes('atrValue * 1')&&code.includes('math.floor')&&!code.includes('unsafe'))
 assert.throws(()=>pine({...p,zone:'UTC")'},opt))
})
test('reject unsupported execution rules, ambiguous sizing and invalid costs',()=>{
 for(const mod of [{trail:1},{positions:2},{even:1},{carry:1}])assert.throws(()=>pine({...plan('Trend'),...mod},opt))
 for(const mod of [{ticks:1.2},{commission:NaN},{root:'NAS100'},{from:to},{contracts:-1}])assert.throws(()=>pine(plan('Trend'),{...opt,...mod}))
})
const id='MNQZ5'
const raw=(t,close=2)=>({ticker:id,window_start:t+'000000',open:1,high:3,low:1,close,volume:50})
test('dated discovery rejects combos and isolates equivalent roots and stale expiries',()=>{
 const a={ticker:id,product_code:'MNQ',first_trade_date:'2025-01-01',last_trade_date:'2025-12-19'}
 assert.equal(discover('MNQ','2025-05-05',[a])[0].id,id)
 assert.equal(discover('NQ','2025-05-05',[a]).length,0)
 assert.equal(discover('MNQ','2026-01-01',[a]).length,0)
 assert.throws(()=>discover('MNQ','2025-05-05',[{...a,ticker:'MNQZ5-MNQH6'}]))
 assert.throws(()=>describe('massive','NAS100',from,to))
 assert.equal(describe('databento',id,from,to).stype_in,'raw_symbol')
 assert.equal(routes.massive.execution,false)
})
test('nanosecond precision, OHLC containment, tick alignment and proxy separation',()=>{
 assert.equal(normalize('massive',id,raw(from)).t,from)
 assert.equal(normalize('databento',id,{...raw(from),raw_symbol:id,ts_event:BigInt(from)*1000000n}).t,from)
 for(const mod of [{ticker:'NAS100_USD'},{window_start:from*1e6},{window_start:from+'000001'},{close:1.1},{volume:-1},{low:2},{adjusted:true}])assert.throws(()=>normalize('massive',id,{...raw(from),...mod}))
})
test('rolling rate gate blocks a sixth call, admits after a full minute',()=>{
 const g=pace();for(let i=0;i<5;i++)assert.equal(g(i),0)
 assert.equal(g(5),59995);assert.equal(g(60000),0)
})
const job=(read,store=new Map())=>({provider:'massive',id,start:from,end:from+86400000+m,scope:'user-a',store,read:Object.assign(read,{fixture:true}),now:()=>to,gate:pace()})
test('atomic resume, correction, observed gaps and scope isolation',async()=>{
 let pass=0
 const a=job((q,c)=>{
  const t=Number(BigInt(q['window_start.gte'])/1000000n)
  if(t===from)return {status:200,rows:[raw(from)]}
  if(!pass)return {status:401}
  return {status:200,rows:[raw(from+86400000,pass===1?2:3)]}
 })
 await assert.rejects(syncFixture(a),/Authorization/)
 assert.equal(a.store.size,1)
 pass=1;const out=await syncFixture(a)
 assert.equal(out.rows.length,2);assert.equal(out.gaps,1)
 pass=2;assert.equal((await syncFixture(a)).corrections,1)
 const other=job(()=>({status:403}),a.store);other.scope='user-b'
 await assert.rejects(syncFixture(other),/Authorization/)
 assert.equal(a.store.size,1)
})
test('pagination cannot redirect, loop, disclose a credential or commit incomplete work',async()=>{
 for(const cursor of ['https://example.com/?apiKey=x','again']){
  const a=job(()=>({status:200,rows:[],cursor}))
  await assert.rejects(syncFixture(a));assert.equal(a.store.size,0)
 }
 await assert.rejects(syncFixture(job(()=>({status:429}))),/Rate limited/)
 await assert.rejects(syncFixture({...job(()=>{}),read:()=>{throw Error('never')}}),/Invalid/)
})
test('event windows remain stage and firm specific with inclusive boundaries',()=>{
 const a={firm:'Lucid',stage:'Funded',product:'LucidDaily'}
 assert(newsWindow(a,from,from+m,'USD high').blocked)
 assert(!newsWindow(a,from,from+m+1,'USD high').blocked)
 assert.equal(newsWindow({...a,stage:'Evaluation'},from,from,'USD high'),null)
 assert(newsWindow({firm:'My Funded Futures',stage:'Funded',product:'Pro'},from,from-2*m,'Tier 1').blocked)
})
