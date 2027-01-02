// Fixed 3:1 bet on positive non-overlapping blocks. Under conditional
// P(positive | past) <= .5 each factor has conditional mean <= 1.
export function evidence(trades,family){
 if(!Number.isSafeInteger(family)||family<1)throw Error('Invalid comparison count')
 let log=0,plus=0,minus=0,largest=0,blocks=0
 for(let i=0;i<trades.length;i++){
  const n=trades[i].pnl
  if(n>0){plus+=n;largest=Math.max(largest,n)}else minus-=n
  if(i%5===4){
   const sum=trades.slice(i-4,i+1).reduce((v,t)=>v+t.pnl,0)
   log+=Math.log(sum>0?1.5:.5);blocks++
  }
 }
 return {family,blocks,adjusted:Math.min(1,Math.exp(Math.log(family)-log)),factor:minus?plus/minus:null,concentration:plus?largest/plus:null}
}
export function walk(rankings,chosen,dates){
 const early=rankings.filter(t=>t.train[0].from===dates[0]&&t.train[0].to===dates[1]&&t.train[0].n>=10&&t.stress[0].n>=10&&t.early>0).sort((a,b)=>b.early-a.early)[0]
 return [early,chosen].map((x,i)=>{
  if(!x)return null
  const v=i?x.validation:x.train[1]
  if(!v)return null
  return {minutes:x.minutes,target:x.target,frozen:dates[i+1],from:v.from,to:v.to,net:v.ret,trades:v.n}
 })
}

