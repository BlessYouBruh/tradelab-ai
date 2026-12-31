import {series,aligned} from './rules.mjs'
import {roll,end,missing} from './frames.mjs'

export const unknown={trend:'Unknown',volatility:'Unknown',labels:['Unknown']}
export function classify(rows,m){
  const sma=series(rows,'SMA',20),atr=series(rows,'ATR',14)
  const high=series(rows,'Previous high',20),low=series(rows,'Previous low',20)
  const volume=series(rows,'Average volume',20)
  const upper=[15,60,240,1440,10080].find(x=>x>m&&x%m===0)
  const slow=upper?roll(rows,m,upper):[]
  const index=upper?aligned(rows,m,slow,upper):[],mean=series(slow,'SMA',8)
  const norm=rows.map((b,i)=>atr[i]/b.c)
  let trend='Unknown',last='',votes=0
  return rows.map((b,i)=>{
    if(i<74||!(atr[i]>0)||!(b.c>0)){
      trend='Unknown';last='';votes=0
      return unknown
    }
    const slope=(sma[i]-sma[i-5])/atr[i],momentum=(b.c-rows[i-5].c)/atr[i]
    const candidate=slope>.25&&momentum>0&&b.c>sma[i]?'Bullish trend':
      slope<-.25&&momentum<0&&b.c<sma[i]?'Bearish trend':'Sideways'
    votes=candidate===last?votes+1:1
    last=candidate
    if(votes>=2)trend=candidate
    let below=0
    for(let j=i-60;j<i;j++)below+=norm[j]<norm[i]?1:norm[j]===norm[i]?.5:0
    const percentile=below/60
    const volatility=percentile>=.8?'High volatility':percentile<=.2?'Low volatility':'Typical volatility'
    const labels=[trend,volatility]
    if(norm[i]>1.1*norm[i-5])labels.push('Expanding volatility')
    if(norm[i]<.9*norm[i-5])labels.push('Contracting volatility')
    if(b.c>high[i])labels.push('Upside breakout')
    if(b.c<low[i])labels.push('Downside breakout')
    if(volume[i]>0&&b.v>volume[i]*1.5)labels.push('Elevated volume')
    const k=index[i]
    if(Number.isFinite(mean[k])&&['Bullish trend','Bearish trend'].includes(trend)&&slow[k].c!==mean[k])
      labels.push((slow[k].c>mean[k])===(trend==='Bullish trend')?'Higher trend aligned':'Higher trend opposed')
    return {trend,volatility,labels,slope,momentum,atr:atr[i],normalized:norm[i],percentile,range:b.h-b.l}
  })
}
export function fresh(rows,m,now,status,confirmed){
  if(status!=='Live'||!confirmed||m<=0||rows.length<76)return false
  const close=end(rows.at(-1).t,m)
  return close<=now&&now<end(close,m)&&!missing(rows,m)
}
export function liveRegime(){
  let previous,interval,condition
  return (all,m,now,status,confirmed)=>{
    if(m<=0||!confirmed||status!=='Live')return unknown
    const tail=all.at(-1)
    if(!tail||end(tail.t,m)>now||now>=end(end(tail.t,m),m))return unknown
    if(previous===all&&interval===m)return condition
    const rows=all.slice(-600)
    previous=all;interval=m
    condition=fresh(rows,m,now,status,confirmed)?classify(rows,m).at(-1):unknown
    return condition
  }
}
// A future contract adapter must supply explicit verified tradable intervals.
// Only compare expected opens inside these intervals, never across closures.
export function missingSessionBars(rows,m,sessions){
  if(!Number.isInteger(m)||m<=0||m>=1440||!sessions?.length)throw Error('Verified intraday sessions required')
  const seen=new Set(rows.map(b=>b.t)),step=m*60000
  let absent=0,previous=-Infinity
  for(const [a,b] of sessions){
    if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||b<=a||a<previous||b-a>86400000)throw Error('Invalid trading session')
    for(let t=a;t+step<=b;t+=step)if(!seen.has(t))absent++
    previous=b
  }
  return absent
}
