// One predeclared origin per morning. Labels overlap across horizons, never pool them.
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null
const rate=a=>(1+a.reduce((s,x)=>s+x.y,0))/(a.length+2)
const total=a=>a.reduce((s,x)=>s+x,0)
const ratio=(n,d)=>d?n/d:null
export function features(day){
 const bars=day.slice(0,30),close=bars[29].c
 const high=Math.max(...bars.map(x=>x.h)),low=Math.min(...bars.map(x=>x.l))
 const up=close>bars[24].c,trend=close>bars[14].c
 const rv=5*total(bars.slice(25).map(x=>x.v))>total(bars.slice(0,25).map(x=>x.v))
 const edge=close>Math.max(...bars.slice(0,25).map(x=>x.h))?1:close<Math.min(...bars.slice(0,25).map(x=>x.l))?-1:0
 return {range:(high-low)/close,state:up===trend?(up?'rising':'falling'):'mixed',rv,edge}
}
export function assess(rows){
 const n=rows.length
 const tp=rows.filter(r=>r.pred&&r.y).length,tn=rows.filter(r=>!r.pred&&!r.y).length
 const pos=total(rows.map(r=>r.y)),calls=rows.filter(r=>r.pred).length
 const error=rows.map(r=>(r.p-r.y)**2-(r.base-r.y)**2),blocks=[]
 for(let i=0;i+5<=n;i+=5)blocks.push(avg(error.slice(i,i+5)))
 return {n,accuracy:ratio(tp+tn,n),balanced:pos&&n>pos?(tp/pos+tn/(n-pos))/2:null,precision:ratio(tp,calls),recall:ratio(tp,pos),
 brier:avg(rows.map(r=>(r.p-r.y)**2)),baseline:avg(rows.map(r=>(r.base-r.y)**2)),calibration:avg(rows.map(r=>r.p-r.y)),
 blockDelta:blocks.length>=2?[Math.min(...blocks),Math.max(...blocks)]:null,
 net:avg(rows.map(r=>r.net)),adverse:avg(rows.map(r=>r.adverse)),favorable:avg(rows.map(r=>r.favorable))}
}
// Freeze only the development partition, never the comparison or final reserve.
export function freezeModel(days,split,meta,now=Date.now()){
 if(split<20||!meta.digest||!Number.isSafeInteger(now)||now<=days.at(-1).at(-1).t+60000)return null
 const early=days.slice(0,split)
 const horizons=[5,15,30].map(minutes=>{
  const train=early.map(d=>({state:features(d).state,y:+(d[29+minutes].c>d[29].c)}))
  const base=rate(train)
  const states={}
  for(const state of ['rising','falling','mixed']){
   const peers=train.filter(t=>t.state===state)
   states[state]=(8*base+total(peers.map(t=>t.y)))/(8+peers.length)
  }
  return {minutes,base,states}
 })
 return {version:'trend18-v1',root:meta.root,source:meta.key,digest:meta.digest,frozenAt:now,through:early.at(-1).at(-1).t,training:split,horizons}
}
// Fixed before evaluation. Symmetric barriers one first-half-hour mean minute range away.
export function barrier(prefix,bars,side){
 const distance=Math.max(.25,Math.ceil(4*avg(prefix.map(b=>b.h-b.l)))/4)
 const entry=bars[0].o
 for(const b of bars){
  const open=(b.o-entry)*side
  if(open>=distance)return 'target'
  if(open<=-distance)return 'stop'
  const up=(side===1?b.h-entry:entry-b.l)>=distance
  const down=(side===1?entry-b.l:b.h-entry)>=distance
  if(up||down)return up&&down?'ambiguous':up?'target':'stop'
 }
 return 'unresolved'
}
export function distribution(rows,cost){
 const sorted=rows.map(r=>r.net).sort((a,b)=>a-b)
 const q=p=>sorted[Math.ceil(sorted.length*p)-1]
 const counts={target:0,stop:0,ambiguous:0,unresolved:0}
 for(const r of rows)counts[r.hit]++
 return {counts,p10:q(.1),median:q(.5),p90:q(.9),doubleCost:avg(sorted)-cost}
}
export function benchmark(days,split,point,cost){
 if(split<20||days.length-split<5)return []
 const f=days.map(features),cut=f.slice(0,split).map(x=>x.range).sort((a,b)=>a-b)[Math.floor(split/2)]
 return [5,15,30].map(minutes=>{
  const labels=days.map((d,i)=>({...f[i],y:+(d[29+minutes].c>d[29].c)}))
  const train=labels.slice(0,split),base=rate(train)
  const rows=labels.slice(split).map((x,j)=>{
   const peers=train.filter(t=>t.state===x.state)
   const p=(8*base+total(peers.map(t=>t.y)))/(8+peers.length)
   const bars=days[split+j].slice(30,30+minutes),entry=bars[0].o,side=p>.5?1:-1
   const pnl=price=>side*(price-entry)*point-cost
   return {...x,p,base,pred:p>.5,hit:barrier(days[split+j].slice(0,30),bars,side),net:pnl(bars.at(-1).c),
    adverse:Math.min(...bars.map(b=>pnl(side>0?b.l:b.h))),favorable:Math.max(...bars.map(b=>pnl(side>0?b.h:b.l)))}
  })
  return {minutes,...assess(rows),distribution:distribution(rows,cost),wide:assess(rows.filter(x=>x.range>cut)),quiet:assess(rows.filter(x=>x.range<=cut)),
   breakout:assess(rows.filter(x=>x.edge)),highVolume:assess(rows.filter(x=>x.rv))}
 })
}
