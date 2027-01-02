import test from 'node:test'
import assert from 'node:assert/strict'
import {ledger,step} from '../assets/session16.mjs'
import {summary} from '../assets/contract-study.mjs'
import {risk} from '../assets/risk17.mjs'
import {scanner,formations,candles} from '../assets/patterns.mjs'
import {journal} from '../assets/alerts20.mjs'
import {protect} from '../assets/backup.mjs'
import {pine} from '../assets/pine.mjs'
import {defaults} from '../assets/simulator.mjs'
import {leaf} from '../assets/rules.mjs'
const bar=(i,o=100,h=o,l=o,c=o)=>({t:60000*i,o,h,l,c,v:1})
const cfg={size:2,fee:.5,ticks:1,root:'MNQ',targets:[3],sequence:{start:0,end:150,count:4,cool:0,trail:0,even:0,partial:1,hold:0,daily:100}}
test('partial economics: one at +1 and one at +3, gross $8 vs $4 loss, $4 friction',()=>{
 for(const side of [1,-1]){
  const b=ledger()
  step(b,bar(0),0,{side,width:1},cfg,3)
  step(b,side>0?bar(1,100,104):bar(1,100,100,96),1,null,cfg,3)
  const t=b.trades[0]
  assert.equal(t.pnl,4)
  assert.equal(t.theoretical,4/12)
  assert.equal(t.required,8/12)
 }
})
test('gap crossing stop exits at opening price with zero full bars on exit minute',()=>{
 const b=ledger()
 step(b,bar(0),0,{side:1,width:1},cfg,3)
 step(b,bar(1),1,null,cfg,3);step(b,bar(2,97),2,null,cfg,3)
 assert.equal(b.pnl,-16);assert.equal(b.trades[0].held,1)
})
test('trailing floor follows prior unrealized peak, not a static floor',()=>{
 const base={root:'MNQ',size:1,profile:{size:50000,loss:100,max:3,model:'Intraday'}}
 const trade={date:'2026-10-01',pnl:10,cost:0,mae:-5,favorable:80,risk:5,held:1}
 const rows=[trade,{...trade,mae:-35,favorable:10}]
 assert.equal(summary(rows,base,1).breach,true)
 assert.equal(summary(rows,{...base,profile:{...base.profile,model:'Static'}},1).breach,false)
})
test('numeric text cannot silently concatenate into equity',()=>{
 const a={profile:{size:50000,loss:100,max:3,model:'Static'},prior:0,peak:0,high:0,today:0,fee:0,payout:0,daily:0,positions:[['MES',-2,100,98,99,95]]}
 assert.equal(risk(a).equity,50020)
 assert.throws(()=>risk({...a,positions:[['MES',-2,'100',98,99,95]]}))
})
test('flat price bars are not doji stars',()=>{
 const a=[108,107,106,105,104,103].map((p,i)=>bar(i,p))
 assert.ok(!candles([...a,bar(6,103,103,99,99),bar(7,98),bar(8,99,103,99,103)],.5).some(e=>e.id==='dojiStar'))
})
test('two opposite bars cannot label both sides of one wick as directional rejection',()=>{
 const push=scanner({contract:'ES',source:'fixture'})
 for(let i=0;i<13;i++)push(bar(i,100,101,99))
 const a=push(bar(13,100,102,98))
 assert.equal(a.events.filter(e=>e.id==='sweep'&&e.side).length,0)
})
test('parallel negative channel is not a falling wedge',()=>{
 const points=[20,10,18,8,16,6].map((price,i)=>({i:i*3,price,side:i%2?-1:1}))
 const found=formations(points,.5,1,()=>1,()=>0).map(x=>x.id)
 assert.ok(found.includes('channel'));assert.ok(!found.includes('wedge'))
})
test('independent alerts do not suppress another source on same instrument',()=>{
 const j=journal({getItem:()=>null,setItem(){}})
 const e={contract:'ES',minutes:1,id:'range',side:1,state:'break',available:60000}
 for(const source of ['one','two'])assert.ok(j.send({...e,source,uid:source},true))
})
test('a confirmed higher-frame crossover is a pulse rather than repeated true on every lower bar',()=>{
 const p={...defaults,symbol:'Synthetic',minutes:1,rules:{'Long entry':{...leaf(),op:'crosses above',frame:5,b:2}}}
 const text=pine(p,{root:'MNQ',from:1,to:2000000000000,commission:2,contracts:1,ticks:1})
 assert.match(text,/timeframe\.change\("5"\)/)
})
import {research} from '../assets/contract-study.mjs'
import {assess,freezeModel} from '../assets/benchmark18.mjs'
import {readBackup} from '../assets/backup.mjs'
const days=Array.from({length:32},(_,i)=>Array.from({length:150},(_,j)=>{
 const o=100+j*.25
 return {t:Date.UTC(2026,0,i+1,14,30+j),o,h:o+.25,l:o,c:o+.25,v:1}
}))
const meta={root:'MNQ',key:'MNQZ26',used:32,mornings:40,digest:'generated'}
const plan={...defaults,symbol:'Synthetic',minutes:1,rules:{'Long entry':{...leaf(),b:3}}}
const settings={root:'MNQ',size:1,fee:0,ticks:0,frames:[1,5],targets:[1,2],stops:[1],prior:0}
test('reversing every exposed evaluation price cannot change training leader or frozen rates',()=>{
 const reversed=days.map((d,i)=>i<22?d:d.map(b=>({...b,o:200-b.o,h:200-b.l,l:200-b.h,c:200-b.c})))
 const run=days=>research({meta,days,plan,settings}),a=run(days),b=run(reversed)
 assert.equal(a.rows.length,4);assert.ok(a.best>=0)
 assert.equal(a.best,b.best)
 assert.deepEqual(a.rows.map(x=>x.train),b.rows.map(x=>x.train))
 assert.notDeepEqual(a.rows.map(x=>x.late),b.rows.map(x=>x.late))
 const now=Date.UTC(2026,3,1)
 assert.deepEqual(freezeModel(days,22,meta,now),freezeModel(reversed,22,meta,now))
 assert.throws(()=>runDuplicate(),/duplicate/)
 function runDuplicate(){research({meta,days,plan,settings:{...settings,targets:[1,1]}})}
})
test('probability reference: two asymmetric forecast errors, perfect decisions but nonzero Brier',()=>{
 const r=assess([{y:1,p:.75},{y:0,p:.125}].map(x=>({...x,base:.5,pred:x.p>.5,net:0,favorable:0,adverse:0})))
 assert.equal(r.brier,5/128);assert.equal(r.baseline,.25);assert.equal(r.balanced,1);assert.equal(r.calibration,-.0625)
})
test('protected transfer rejects a wrong instrument, impossible reward and damaged envelope',async()=>{
 const body={format:1,build:'1.0.0-rc.2',settings:{},records:{paper:{accounts:[],events:[]},guided:{versions:[],attempts:[],reports:[],health:[],searches:[],outcomes:[]},research:{profiles:[],runs:[],exposure:[]},experiments:{log:[]}}}
 const item={meta:{...meta,key:'ESZ26'},settings,plan:{name:'Fixture'},rows:[{train:{},late:{},target:1,minutes:1,stop:1}],family:1,best:0,skips:[]}
 const pass='generated test passphrase'
 globalThis.localStorage={getItem:k=>k==='tradelab.contractStudies.v1'?JSON.stringify([item]):null}
 try{
  await assert.rejects(protect(body,pass,true))
  item.meta.key=meta.key;item.rows[0].target=-1
  await assert.rejects(protect(body,pass,true))
  item.rows[0].target=1
  const bytes=await protect(body,pass,true)
  assert.deepEqual(await readBackup(bytes,pass),body)
  bytes[bytes.length-1]^=1;await assert.rejects(readBackup(bytes,pass))
 }finally{delete globalThis.localStorage}
})
import {revisionReasons,singleRevision} from '../assets/contract-study.mjs'
test('legacy study recalculation preserves the original and restricts the worker to one setting',()=>{
 const report={version:'1.0.0',when:'fixture',meta,plan,settings:{...settings,pattern:'geometry-1/any/match',profile:{model:'Intraday'},sequence:cfg.sequence},rows:[{minutes:5,stop:2,target:3},{minutes:1,stop:1,target:2}]}
 const copy=structuredClone(report)
 assert.equal(revisionReasons(report).length,4)
 const x=singleRevision(report,1,20)
 assert.deepEqual(x.settings.frames,[1])
 assert.deepEqual(x.settings.targets,[2])
 assert.deepEqual(x.settings.stops,[1])
 assert.equal(x.settings.pattern,'geometry-2/any/match')
 assert.equal(x.original.digest,meta.digest)
 assert.equal(x.settings.prior,20)
 assert.deepEqual(report,copy)
 assert.throws(()=>singleRevision({...report,meta:{...meta,digest:''}},0,0))
 assert.throws(()=>singleRevision({...report,meta:{...meta,key:'ESZ26'}},0,0),/Contract mismatch/)
 assert.throws(()=>singleRevision({...report,meta:{...meta,root:'ES'}},0,0),/Contract mismatch/)
 assert.throws(()=>singleRevision({...report,when:''},0,0))
 assert.throws(()=>singleRevision(report,0,-1))
 assert.deepEqual(revisionReasons({...report,version:'1.0.1',settings:x.settings}),[])
})
