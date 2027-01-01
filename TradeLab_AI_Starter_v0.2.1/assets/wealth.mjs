export function project({capital,deposit,target,rate,vol,years,floor}){
  if(![capital,deposit,target,rate,vol,years,floor].every(Number.isFinite)||capital<=0||target<=0||deposit<0||
    rate<=-100||rate>100||vol<0||vol>100||!Number.isInteger(years)||years<1||years>60||floor<0||floor>=capital||
    Math.max(capital,deposit,target)>1e12)throw Error('Check amounts, floor below capital, 1–60 years and rates above −100% through 100%.')
  let seed=9843,hits=0,ruins=0
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)+.5)/4294967296
  const mean=Math.log1p(rate/100)/12,sigma=vol/100/Math.sqrt(12)
  const balances=[],draws=[],streaks=[]
  for(let i=0;i<1000;i++){
    let cash=capital,peak=cash,dd=0,loss=0,worst=0,hit=cash>=target
    for(let j=0;j<years*12;j++){
      const z=Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random())
      const growth=Math.exp(mean+sigma*z)
      cash=cash*growth+deposit
      peak=Math.max(cash,peak);dd=Math.max(dd,1-cash/peak)
      loss=growth<1?loss+1:0;worst=Math.max(worst,loss)
      hit||=cash>=target*(1-1e-13)
      if(cash<=floor*(1+1e-13)){ruins++;break}
    }
    if(hit)hits++
    balances.push(cash);draws.push(dd);streaks.push(worst)
  }
  const range=values=>{values.sort((a,b)=>a-b);return [values[49],values[499],values[949]]}
  return {balance:range(balances),draw:range(draws),loss:range(streaks),hits,ruins}
}
