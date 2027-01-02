import test from 'node:test'
import assert from 'node:assert/strict'
import {scanner,registry,candles,formations} from '../assets/patterns.mjs'
export const meta={contract:'NQZ26',source:'fixture'}
const bar=(c,i)=>({o:c,h:c+1,l:c-1,c,v:1,t:i*60000})
test('strict delayed pivot, causal replay, invalid inputs',()=>{
 const rows=Array.from({length:20},(_,i)=>bar(i===8?110:100,i))
 const run=a=>{const push=scanner(meta);return a.map(b=>push(b))}
 const x=run(rows)
 assert.equal(x[9].pivot,undefined)
 assert.equal(x[10].pivot.available,660000)
 assert.equal(x[10].pivot.i,8)
 assert.equal(x[12].ready,false)
 assert.deepEqual(run([...rows,bar(134,20)]).slice(0,20),x)
 for(const patch of [{v:0},{h:NaN},{l:98.1},{final:false},{contract:'ES'},{t:120000}]){
  const push=scanner(meta);push(rows[0]);assert.throws(()=>push({...rows[1],...patch}))
 }
 assert.throws(()=>scanner(meta)(rows[0],59999))
})
test('range holds then follows through, fails or expires',()=>{
 for(const [tail,state] of [[[102,104],'retest'],[[100],'failed'],[[105,105,105],'expired']]){
 const push=scanner({...meta,retest:2})
 const events=[...Array(13).fill(100),102,...tail].map(bar).flatMap(b=>push(b).events).filter(x=>x.id==='range')
 assert.equal(events[0].state,'break');assert.equal(events.at(-1).state,state)
 }
})
test('swing geometry and mirrors',()=>{
 for(const [id,a] of Object.entries({double:[20,10,20],triple:[20,10,20,10,20],shoulders:[20,10,25,10,20],rectangle:[20,10,20,10],channel:[20,10,22,12],triangle:[20,10,18,12],ascendingTriangle:[20,10,20,12],descendingTriangle:[20,10,18,10],wedge:[20,10,21,13],broadening:[20,10,22,8],flag:[20,10,19,9],pennant:[20,10,18,12]})){
 for(const s of [1,-1]){
 const p=a.map((v,i)=>({price:50+s*v,i:i*3,side:i%2?-s:s}))
 const expected=s===1?id:({ascendingTriangle:'descendingTriangle',descendingTriangle:'ascendingTriangle'}[id]||id)
 assert.ok(formations(p,.5,1,()=>s,()=>30*s).some(x=>x.id===expected),expected)
 assert.deepEqual(formations(p,.5,100,()=>s,()=>0),[])
 }}
})
test('candle catalog reachability and negative controls',()=>{
 const missing=new Set(registry.filter(x=>x.family==='candle').map(x=>x.id))
 assert.deepEqual(candles(Array(9).fill({o:1,h:1,l:1,c:1}),1),[])
 let seed=7
 const n=k=>Math.floor(((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)*k)
 for(let j=0;j<30000&&missing.size;j++){
 const rows=Array.from({length:9},()=>{const o=20+n(8),c=20+n(8);return {o,c,h:Math.max(o,c)+n(4),l:Math.min(o,c)-n(4)}})
 for(const e of candles(rows,1))missing.delete(e.id)
 }
 const wide={o:10,h:31,l:9,c:30},small={o:17,h:20,l:15,c:16}
 assert.ok(candles([{c:1},{},{},{c:9},wide,small,small,small,{...wide,c:32,h:32}],1).some(e=>e.id==='methods'))
 missing.delete('methods');assert.deepEqual([...missing],[])
})
import {gate,studyPatterns,consensus,scan} from '../assets/fusion.mjs'
test('closed higher frames, conflicts, fail closed and fixed cost reference',()=>{
 const day=Array.from({length:150},(_,i)=>bar(100+i,i))
 assert.equal(scan(day.slice(0,29),5,{key:'fixture'}).length,5)
 assert.equal(consensus([1,-1].map(side=>({side,state:'break'}))),'conflict')
 assert.throws(()=>gate(day,15,'geometry-2/any/trend'))
 assert.equal(gate(day,1,'geometry-2/range/trend')(14,1),false)
 const r=studyPatterns(Array(25).fill(day),20,{key:'fixture'},2,3)
 assert.equal(r.comparisons.length,15)
 assert.equal(r.comparisons[0].net,5)
 assert.equal(r.comparisons[0].stress,2)
 assert.equal(r.byFrame[10].ready,50)
})
import {journal} from '../assets/alerts20.mjs'
test('opt in, persistent deduplication, cooldown and failure override',()=>{
 let data
 const store={getItem:()=>data,setItem:(k,v)=>data=v}
 const a=journal(store),e={uid:'one',contract:'demo',minutes:1,id:'range',state:'break',available:1}
 assert.equal(a.send(e,false),false)
 assert.equal(a.send({...e,state:'forming'},true),false)
 assert.equal(a.send(e,true),true)
 const b=journal(store)
 assert.equal(b.send(e,true),false)
 assert.equal(b.send({...e,uid:'two',available:60001},true),false)
 for(const uid of ['a','b'])assert.ok(b.send({...e,uid,state:'failed'},true))
 b.read();assert.ok(b.history.every(x=>x.read));b.clear();assert.equal(journal(store).history.length,0)
})
import {extended} from '../assets/patterns.mjs'
test('extended shapes require prior context and meaningful displacement',()=>{
 for(const s of [1,-1])for(const [id,prices,spacing] of [
 ['rounding',[20,10,20],8],['cup',[20,10,20,17],8],['spike',[20,10,20],3],
 ['diamond',[20,10,22,8,19,11],3],['measured',[20,10,15,5],3],['pullback',[20,10,15],3]]){
 const pivots=prices.map((v,k)=>({price:100+s*v,i:5+k*spacing,side:k%2?-s:s}))
 const rows=Array.from({length:33},(_,i)=>({c:100+s*(i<5?['diamond','cup'].includes(id)?15:25:10+10*((i-13)/8)**2)}))
 assert.ok(extended(pivots,rows,1,.5).some(e=>e.id===id),id)
 assert.ok(!extended(pivots,rows,50,.5).length)
 }
})
import {scenario,segment} from '../assets/intelligence.mjs'
test('signed stop and target on both sides including trailed profit',()=>{
 for(const side of [-1,1]){
  const p={side,entry:100,stop:-2,goal:6}
  assert.deepEqual(scenario(p),{stop:100-side*2,goal:100+side*6})
  assert.equal(scenario({...p,stop:1}).stop,100+side)
 }
})
test('fitted boundary uses source indices and last visible minute',()=>{
 assert.deepEqual(segment({anchors:[{i:2,t:600000}],minutes:5,end:1500000,available:1800000},{base:100,slope:2}),[{time:600,value:104},{time:1740,value:110}])
})
test('historical notices carry mode and preserve critical transitions',()=>{
 let raw
 const s={getItem:()=>raw,setItem:(k,v)=>raw=v},a=journal(s)
 a.prefs.filter='double';a.prefs.sound=true
 for(const state of ['break','failed','invalidated','BUY','SELL','EXIT','SUSPENDED','closed','review']){
  const e={state,source:'FirstRate',contract:'MNQZ26',minutes:5,available:120000,uid:state,id:state==='break'?'double':'strategy'}
  assert.ok(a.send(e,true));assert.ok(!a.send(e,true))
 }
 const b=journal(s)
 assert.ok(b.prefs.sound)
 assert.ok(b.history.every(x=>x.mode==='historical replay'&&x.minutes===5&&x.contract==='MNQZ26'))
})
