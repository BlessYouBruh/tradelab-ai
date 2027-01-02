import test from 'node:test'
import assert from 'node:assert/strict'
import {source,openBook,viewBars,accept,status,universe,scales} from '../assets/online.mjs'
import {allocation,profile,durationFlag,validateVersions} from '../assets/firms.mjs'
import {evidence} from '../assets/evidence.mjs'
const symbol='NAS100_USD'
const quote=(t,bid=2)=>({kind:'quote',symbol,t,bid,ask:bid+2})
const history=(...minutes)=>({kind:'history',symbol,rows:minutes.map(m=>[m*60000,2,3,1,2,4])})
test('market permissions fail closed',()=>{
 assert.equal(new Set(universe.map(k=>source(k).id)).size,6)
 assert(universe.every(k=>!source(k).execution))
 assert.equal(source('NQ').stream,false)
 assert.equal(source('US500').symbol,'SPX500_USD')
 assert.throws(()=>openBook('MNQ'))
 assert.throws(()=>source('__proto__'))
})
test('atomic M1 changes, no fabricated or gap-spanning history',()=>{
 const b=openBook(symbol)
 accept(b,history(0,1,3,4),300000)
 assert.deepEqual(viewBars(b,2).map(x=>x.v),[8])
 assert.deepEqual(viewBars(b,-1),[])
 assert.throws(()=>accept(b,history(2,2)))
 assert.throws(()=>accept(b,history(2,5),300000))
 assert.equal(b.minutes.size,4)
 const patch=history(1,2);patch.rows[0][4]=3
 accept(b,patch)
 assert.equal(b.changes,1)
 assert.equal(viewBars(b,2)[0].c,3)
 assert.equal(viewBars(b,2).length,2)
})
test('sampled quotes, identity, deduplication, stale, suspension, reconnect, confirmed precedence',()=>{
 const b=openBook(symbol)
 assert(!accept(b,{...quote(0),symbol:'ES'}))
 assert(!accept(b,{...quote(0),ask:1}))
 accept(b,quote(0),0)
 assert(!accept(b,quote(0,40),1))
 assert.match(status(b,16000),/STALE/)
 accept(b,{kind:'suspended',symbol})
 assert.match(status(b,16000),/NOT TRADEABLE/)
 b.block='RECONNECTING';accept(b,quote(250,4),350)
 assert.match(status(b,350),/PRACTICE/)
 assert.deepEqual(viewBars(b,-1),[{t:0,o:3,h:5,l:3,c:5,v:2,partial:'observed'}])
 accept(b,history(0))
 assert.equal(viewBars(b,1)[0].c,2)
 assert.equal(viewBars(b,1).length,1)
 for(const m of scales)assert(Array.isArray(viewBars(b,m)))
})
test('bounded working window retains most recent bars on late pages',()=>{
 const b=openBook(symbol)
 for(let i=1;i<=16000;i+=4000)accept(b,history(...Array.from({length:4000},(_,j)=>j+i)))
 accept(b,history(0))
 assert.equal(b.minutes.size,15000)
 assert.equal(viewBars(b,1)[0].t,1001*60000)
 for(let i=0;i<7210;i++)accept(b,quote(i*1000))
 assert.equal(b.seconds.size,7200)
})
test('Lucid caps, multi-account correlated gross exposures and distinct stages',()=>{
 const p=profile('Lucid','LucidFlex',50000,'Evaluation')
 assert.equal(p.target,3000)
 assert.deepEqual(allocation(p,2,{NQ:1,MNQ:5,ES:-2,MES:6}),{loss:4000,nas:60,sp:260,over:true})
 assert.equal(profile('Lucid','LucidFlex',50000,'Live').loss,undefined)
 assert.equal(profile('Lucid','LucidDirect',100000,'Funded').loss,3500)
 assert.equal(profile('Topstep','Trading Combine',50000,'Evaluation').loss,2000)
 assert.equal(profile('My Funded Futures','Builder',25000,'Evaluation').target,1500)
 assert.throws(()=>profile('Lucid','LucidPro',0,'Evaluation'))
})
test('profit concentration uses actual timestamps, strictly over half',()=>{
 const a=[{entry:10,exit:5010,pnl:5},{entry:10,exit:5011,pnl:5}]
 assert.equal(durationFlag(a),false)
 a[0].pnl++;assert.equal(durationFlag(a),true)
 assert.equal(durationFlag([{pnl:10}]),null)
})
test('two positive blocks yield 2.25 capital with a conservative family adjustment',()=>{
 const a=Array.from({length:11},()=>({pnl:1}))
 assert.equal(evidence(a,2).blocks,2)
 assert(Math.abs(evidence(a,2).adjusted-2/2.25)<1e-10)
 assert.equal(evidence(a,3).adjusted,1)
 assert.equal(evidence(a,2).factor,null)
 assert.throws(()=>evidence(a,0))
})


test('restored reference cannot silently substitute new caps',()=>{
 const versions=[{...profile('Lucid','LucidFlex',50000,'Evaluation'),savedAt:1}]
 validateVersions({active:0,versions})
 assert.throws(()=>validateVersions({active:1,versions}))
 versions[0].max=40
 assert.throws(()=>validateVersions({active:0,versions}))
})
