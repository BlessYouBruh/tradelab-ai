import test from 'node:test'
import assert from 'node:assert/strict'
import {cash,cleanDays,fill,summary,research} from '../assets/contract-study.mjs'
import {metrics,model} from '../assets/edge.mjs'
import {rules} from '../assets/firms.mjs'
import {defaults} from '../assets/simulator.mjs'
import {leaf} from '../assets/rules.mjs'
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b)
const settings={root:'MNQ',size:1,fee:2,ticks:1,frames:[1,2,3,5,10,15,30,60,120,240,1440],targets:[1,2],stops:[1],prior:0}
const days=Array.from({length:16},(_,i)=>Array.from({length:150},(_,j)=>{
 const o=100+j*.25
 return {t:Date.UTC(2026,0,i+1,14,30+j),o,h:o+.25,l:o,c:o+.25,v:1}
}))
const meta={root:'MNQ',key:'MNQZ26',mornings:20,used:16}
const plan={...defaults,symbol:'Synthetic',minutes:1,rules:{'Long entry':{...leaf(),b:3}}}
test('planned 1R versus empirical MNQ audit including flats and trading costs',()=>{
 const sample=metrics([...Array(10).fill({pnl:344.9,cost:5}),...Array(6).fill({pnl:-910/3-5,cost:5})])
 near(sample.be,9250/19597)
 near(sample.net.ev,99.9375)
 assert.equal(sample.gross.win,.625)
 assert.equal(model(.5,1,0).be,.5)
 const flat=metrics([{pnl:9,cost:1},{pnl:-11,cost:1},{pnl:-1,cost:1}])
 near(flat.be,((2/3)*10+1)/20)
})
test('contract units, short and long cash, no double fees and invalid ticks',()=>{
 for(const [root,point] of Object.entries({NQ:20,MNQ:2,ES:50,MES:5})){
  for(const s of [-1,1])assert.deepEqual(cash(s,s,root,2,1.25,1),{cost:5+point,pnl:point-5})
 }
 assert.throws(()=>cash(-1,.1,'ES',1,2,1))
 assert.throws(()=>cash(1,1,'MNQ',.5,2,1))
})
test('stop first on ambiguous bar, adverse gap, short exit, rounding and flatten at noon',()=>{
 const s={side:1,at:0,width:1.12,exit:150}
 const bars=structuredClone(days[0])
 bars[0]={...bars[0],o:100,l:99,h:101,c:100}
 const loss=fill(bars,s,1,settings)
 assert.equal(loss.pnl,-7);assert(loss.ambiguous);assert.equal(loss.risk,2)
 bars[0].l=100;bars[0].h=100;bars[1].o=97
 assert.equal(fill(bars,s,2,settings).pnl,-11)
 assert.equal(fill(bars,{...s,side:-1},2,settings).pnl,-.5)
 assert.equal(fill(days[0],{...s,width:90},2,settings).reason,'noon')
 assert.equal(fill(days[0],{...s,exit:1},2,settings).reason,'rule')
})
test('reject wrong root, gap, overlap, bad tick and reserve exposure',()=>{
 cleanDays(days,meta)
 assert.throws(()=>cleanDays(days,{...meta,key:'NQZ26'}))
 assert.throws(()=>cleanDays(days,{...meta,used:17}))
 for(const mutate of [a=>a[0].pop(),a=>a[0][0].c+=.1,a=>a[0]=a[1]]){
  const a=structuredClone(days);mutate(a);assert.throws(()=>cleanDays(a,meta))
 }
})
test('joint replay uses new exits for each target, reports unsupported intervals and preserves plan',()=>{
 const r=research({meta,days,settings,plan})
 assert(r.skips.some(x=>x.startsWith('240m')))
 assert(r.rows[0].train.ev!==r.rows[1].train.ev)
 assert.equal(r.rows[0].train.n,11)
 assert.equal(r.rows[0].late.n,5)
 assert(!r.qualified)
 assert.equal(plan.minutes,1)
 assert.throws(()=>research({meta,days,settings,plan:{...plan,trail:1}}))
})
test('closed higher frame, insufficient warmup, custom minutes, short only, session exclusion',()=>{
 const p={...plan,market:'Margin',rules:{'Short entry':{...leaf(),frame:15,b:2}}}
 const r=research({meta,days,settings,plan:p})
 assert(r.rows[0].train.n>0);assert(r.skips.some(x=>x.includes('higher interval')))
 const q=research({meta,days,settings:{...settings,frames:[4]},plan:{...plan,start:'02:00',finish:'05:00'}})
 assert.equal(q.rows[0].train.n,0)
 assert.equal(q.best,-1)
})
test('floating adverse movement triggers allowance before positive closed P&L',()=>{
 const a={...settings,profile:rules('Topstep','Trading Combine',50000,'Evaluation','Standard')}
 const x=summary([{mae:-2000,pnl:100,cost:5,risk:150,held:5}],a,1)
 assert.equal(x.dd,0);assert.equal(x.floating,2000);assert(x.breach&&x.screen)
 const f=rules('Lucid','LucidFlex',50000,'Funded','Standard')
 assert(summary([{mae:-1,pnl:1,cost:1}],{...a,profile:f,size:21},1).over)
})
