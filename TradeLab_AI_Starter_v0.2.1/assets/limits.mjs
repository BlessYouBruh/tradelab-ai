// Synthetic / spot capital scenarios. Never map their unit quantities to CME contracts.
export const exceptions={
 '2026-01-01':'00:00','2026-01-19':'11:45','2026-02-16':'11:45','2026-04-03':'08:00',
 '2026-05-25':'11:45','2026-06-19':'11:45','2026-07-03':'11:45','2026-09-07':'11:45',
 '2026-11-26':'11:45','2026-11-27':'12:00','2026-12-24':'12:00','2026-12-25':'00:00'
}
export function inSession(c,date,time){
 const day=new Date(date+'T00:00:00Z').getUTCDay()
 if(day===6||day===0&&time<c.open||day===5&&time>=c.open)return false
 if(c.combine&&['2025-12-31','2026-12-24'].includes(date)&&time>=c.open)return false
 const close=c.combine?exceptions[date]??c.close:c.close
 return time>=c.open||time<close
}
export function scenario(ref){
 if(!ref?.target||!ref.loss||!ref.option||!ref.model)return null
 const combine=ref.product==='Trading Combine'
 return {capital:ref.size,target:100*ref.target/ref.size,second:0,daily:ref.daily?100*ref.daily/ref.size:100,
  total:100*ref.loss/ref.size,model:ref.model,lock:ref.lock!=null,offset:ref.lock||0,days:ref.days||0,
  consistency:ref.consistency||100,max:0,zone:'America/Chicago',reset:'17:00',open:'17:00',
  close:combine?'15:10':'15:45',fee:0,payout:0,split:0,soft:true,combine,named:true,
  timed:combine||ref.firm==='Lucid',referenceFirm:ref}
}
// Fixed-seed circular block bootstrap. Replay closed net amounts, never extrapolate fills.
export function blocks(trades,limit){
 if(trades.length<30)return null
 const a=trades.map(t=>t.pnl),n=a.length,means=[]
 let seed=12027,breaches=0
 for(let r=0;r<200;r++){
  let sum=0,peak=0,dd=0,j=0
  for(let i=0;i<n;i++){
   if(i%5===0){seed=(Math.imul(1664525,seed)+1013904223)>>>0;j=Math.floor(n*seed/4294967296)}
   sum+=a[j++%n];peak=Math.max(peak,sum);dd=Math.max(dd,peak-sum)
  }
  if(limit>0&&dd>=limit)breaches++
  means.push(sum/n)
 }
 means.sort((x,y)=>x-y)
 return {low:means[9],high:means[189],breaches:limit>0?breaches:null}
}
