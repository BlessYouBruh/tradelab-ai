import test from 'node:test'
import assert from 'node:assert/strict'
import {candidates,patterns,search,assess,settings,compatible} from '../assets/discovery.mjs'
import {strategy,templates} from '../assets/guided.mjs'
import {validate} from '../assets/simulator.mjs'
import {profile} from '../assets/challenge.mjs'
import {series,compile} from '../assets/rules.mjs'
import {providerError} from '../assets/database.mjs'
const base=strategy({...templates.Trend,name:'Frozen',symbol:'Synthetic',minutes:240,capital:10000,size:1,stop:2,reward:2})
const options={limit:12,objective:'Consistency',direction:'Long',maxDD:10,seed:42,budget:12,synthetic:true}
const makeRows=n=>Array.from({length:n},(_,i)=>{
  const price=k=>100+Math.sin(k/5)*6+k*.01
  const o=price(i),c=price(i+1)
  return {t:Date.UTC(2021,0,1)+i*14400000,o,c,h:Math.max(o,c)+.2,l:Math.min(o,c)-.2,v:100+i%10}
})
const rows=makeRows(400)
const plans=candidates(base,options)
test('twelve validated families, directional constraints and limits',()=>{
  assert.equal(plans.length,12)
  for(const x of plans)validate(x.p)
  assert.equal(candidates(base,{...options,limit:3}).length,3)
  assert.throws(()=>candidates(base,{...options,direction:'Short'}),/Shorts/)
  const both=candidates({...base,market:'Margin'},{...options,direction:'Both'})
  for(const x of both)assert(validate(x.p).rules['Short entry'])
  assert.throws(()=>candidates(base,{...options,limit:17}))
  const bad=structuredClone(base)
  bad.rules['Long entry'].items[0].left='Future high'
  assert.throws(()=>candidates(bad,options))
})
test('past events unchanged by altering later prices and volume',()=>{
  const after=structuredClone(rows)
  for(const b of after.slice(200)){b.c*=2;b.h*=2;b.v*=10}
  for(const {p} of plans){
    const a=compile(rows,p,100),b=compile(after,p,100)
    for(let i=0;i<200;i++)assert.equal(a.signals[0](i),b.signals[0](i))
  }
  assert.equal(series(rows,'Average volume',3)[2],101)
  const fixed=rows.map(b=>({...b,o:100,c:101,h:102,l:99}))
  const all=patterns(fixed,240)[0]
  assert.equal(all.n,379)
  assert(Math.abs(all.mean-1)<1e-10)
})
test('reproducible scenarios, account outcomes, rejection and excluded partition',()=>{
  const input={plans:plans.slice(0,2),options:{...options,profile:{...profile,max:1}},rows,total:500}
  const run=search(input)
  assert.deepEqual(search(input),run)
  assert(run.results.every(x=>x.runs.length===24))
  assert(run.results.some(x=>x.state==='Rejected'&&x.reasons.includes('Historical account breach')))
  assert.throws(()=>search({...input,rows:makeRows(500)}),/partition/)
  assert.throws(()=>settings(400,{...options,budget:0}))
  assert.throws(()=>search({...input,options:{...options,limit:1}}))
  const capped=search({...input,plans,rows:makeRows(2400),total:3000,options:{...options,budget:1}})
  assert(capped.spent<=1e6&&capped.results.some(x=>x.error?.includes('budget')))
})
test('improvements preserve original, cost settings and run on the same sample',()=>{
  const copy=structuredClone(base)
  const edits=candidates(base,{...options,improve:true})
  assert.deepEqual(edits[0].p,copy)
  for(const {p} of edits)assert.deepEqual([p.fee,p.slip,p.capital],[copy.fee,copy.slip,copy.capital])
  const out=search({plans:edits,rows,total:500,options})
  assert(out.results.every(x=>!x.error))
  assert.deepEqual(base,copy)
  assert(out.results.some(x=>x.validation.ret!==x.shock))
})
test('reuse requires matching settings, provenance, costs, exposures and engine version',()=>{
  const a={app:'0.8.0',meta:{hash:'a',venue:'Kraken'},options,plans,exposed:false}
  assert(compatible(a,structuredClone(a)))
  for(const patch of [{app:'old'},{meta:{hash:'b',venue:'Kraken'}},{meta:{hash:'a',venue:'Bitstamp'}},{options:{...options,seed:7}},{exposed:true}])assert(!compatible(a,{...a,...patch}))
  const b=structuredClone(a)
  b.plans[0].p.fee+=.01
  assert(!compatible(a,b))
})
test('stress, sample size, repeated tests and drawdown affect status',()=>{
  const r={stats:{n:50,top:20,dd:4,expectancy:3},validation:{dd:5,trades:20,exp:2},mc:{ci:[1,5]},segments:Array(4).fill({baseline:{ret:1}}),sweep:[],stress:[{ret:2}]}
  assert.equal(assess(r,{...options,synthetic:false}).tier,0)
  assert.equal(assess(r,{...options,synthetic:false,repeated:true}).tier,1)
  assert.equal(assess({...r,stress:[{ret:-2}]},options).tier,2)
  assert.equal(assess({...r,stats:{...r.stats,n:2}},options).tier,3)
  assert.equal(assess(r,{...options,maxDD:3}).tier,4)
  assert.match(providerError(403),/denied.*403/)
})
