import {frames,end,roll,missing} from './frames.mjs'
export const metrics=['Close','Open','High','Low','Volume','Average volume','SMA','EMA','RSI','ATR','MACD','Signal','Upper band','Lower band','Previous high','Previous low','Body','Upper wick','Lower wick']
export const groups=['Long entry','Short entry','Long exit','Short exit','Market filter']
export const leaf=()=>({left:'Close',a:20,op:'>',right:'EMA',b:20,value:0,frame:0})
export function validateRules(node,base,depth=0){
  if(!node||depth>5)throw Error('Invalid rule or nesting beyond five levels')
  if(node.items){
    if(!['AND','OR'].includes(node.join)||!Array.isArray(node.items)||!node.items.length||node.items.length>20)throw Error('Empty or invalid group')
    const pairs=new Map()
    for(const child of node.items){
      validateRules(child,base,depth+1)
      if(child.items||node.join!=='AND')continue
      const key=(name,n)=>['EMA','SMA','ATR','RSI','Previous high','Previous low','Upper band','Lower band'].includes(name)?name+n:name
      const k=[child.frame,key(child.left,child.a),key(child.right,child.b)].join('/')
      const range=pairs.get(k)||[-Infinity,Infinity]
      const x=child.right==='Number'?child.value:0
      if(['>','crosses above'].includes(child.op))range[0]=Math.max(range[0],x)
      else range[1]=Math.min(range[1],x)
      if(range[0]>=range[1])throw Error('Conflicting AND rules')
      pairs.set(k,range)
    }
    return
  }
  const {left,right,a,b,op,value,frame}=node
  if(!metrics.includes(left)||![...metrics,'Number'].includes(right)||!['>','<','crosses above','crosses below'].includes(op)||
    ![a,b].every(n=>Number.isInteger(n)&&n>=2&&n<=500)||!Number.isFinite(value))throw Error('Check both operands and periods (2–500)')
  if(left===right&&(a===b||!['EMA','SMA','RSI','ATR','Upper band','Lower band','Previous high','Previous low'].includes(left)))throw Error('Cannot compare identical inputs')
  if(frame!==0&&(!frames.includes(frame)||frame<=base||(frame===43200?1440%base:frame%base)))throw Error('Choose a compatible higher interval')
}
function ema(x,n){
  let sum=0,count=0,last
  return x.map(v=>{
    if(!Number.isFinite(v))return NaN
    if(++count<=n){sum+=v;last=count===n?sum/n:NaN}
    else last+=2/(n+1)*(v-last)
    return last
  })
}
export function series(rows,type,n){
  const close=rows.map(b=>type==='Average volume'?b.v:b.c)
  if(type==='EMA')return ema(close,n)
  if(type==='Signal'||type==='MACD'){
    const slow=ema(close,26),line=ema(close,12).map((v,i)=>v-slow[i])
    return type==='Signal'?ema(line,9):line
  }
  let sum=0,squares=0,gain=0,loss=0,atr=0
  return rows.map(({o,h,l,c,v},i)=>{
    const prev=close[i-1]??c
    switch(type){
      case 'Average volume':
        sum+=v
        if(i>=n)sum-=close[i-n]
        return i<n-1?NaN:sum/n
      case 'Close':return c
      case 'Open':return o
      case 'High':return h
      case 'Low':return l
      case 'Volume':return v
      case 'Body':return Math.abs(c-o)
      case 'Upper wick':return h-Math.max(c,o)
      case 'Lower wick':return Math.min(c,o)-l
      case 'RSI':{
        gain=gain*(i<=n?1:1-1/n)+Math.max(c-prev,0)/n
        loss=loss*(i<=n?1:1-1/n)+Math.max(prev-c,0)/n
        return i<n?NaN:loss?100*gain/(gain+loss):gain?100:50
      }
      case 'ATR':
        atr=atr*(i<n?1:1-1/n)+(Math.max(h,prev)-Math.min(l,prev))/n
        return i<n-1?NaN:atr
      case 'Previous high':
      case 'Previous low':{
        if(i<n)return NaN
        const high=type==='Previous high'
        let extreme=high?-Infinity:Infinity
        for(let j=i-n;j<i;j++)extreme=high?Math.max(extreme,rows[j].h):Math.min(extreme,rows[j].l)
        return extreme
      }
      default:{
        sum+=c;squares+=c*c
        if(i>=n){sum-=close[i-n];squares-=close[i-n]**2}
        if(i<n-1)return NaN
        const mean=sum/n
        return type==='SMA'?mean:mean+(type==='Upper band'?2:-2)*Math.sqrt(Math.max(0,squares/n-mean**2))
      }
    }
  })
}
export function aligned(rows,base,higher,m){
  let j=-1
  return rows.map(b=>{
    while(j+1<higher.length&&end(higher[j+1].t,m)<=end(b.t,base))j++
    return j
  })
}
export function compile(rows,p,development){
  const base=p.minutes,cache=new Map(),sets=new Map(),observations=[]
  if(missing(rows,base))throw Error('Noncontiguous primary bars')
  function build(node,group){
    if(!node)return ()=>group==='Market filter'
    if(node.items){
      const children=node.items.map(x=>build(x,group))
      return i=>node.join==='AND'?children.every(f=>f(i)):children.some(f=>f(i))
    }
    const {left,right,op,a,b,value}=node,m=node.frame||base
    if(!sets.has(m)){
      const bars=roll(rows,base,m)
      sets.set(m,{bars,index:aligned(rows,base,bars,m)})
    }
    const {bars,index}=sets.get(m)
    function values(type,n){
      const k=[m,type,n].join('/')
      if(!cache.has(k))cache.set(k,series(bars,type,n))
      return cache.get(k)
    }
    const x=values(left,a),y=right==='Number'?null:values(right,b)
    const diff=j=>x[j]-(y?y[j]:value)
    const signal=i=>{
      const j=index[i],d=diff(j)
      if(op==='>')return d>0
      if(op==='<')return d<0
      if(index[i-1]===j)return false
      return op==='crosses above'?d>0&&diff(j-1)<=0:d<0&&diff(j-1)>=0
    }
    if(!Number.isFinite(diff(index[development-2]-(op.includes('crosses')?1:0))))throw Error('Insufficient development history for '+left+' / '+right+' at '+m+' min')
    observations.push({group,rule:node,matched:signal(rows.length-1)})
    return signal
  }
  return {signals:groups.map(g=>build(p.rules[g],g)),observations}
}
const formats=new Map()
function local(t,zone){
  if(!formats.has(zone))formats.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',weekday:'short'}))
  const parts=Object.fromEntries(formats.get(zone).formatToParts(t).map(x=>[x.type,x.value]))
  return {day:parts.weekday,time:parts.hour+':'+parts.minute}
}
export function session(t,p){
  function active(zone,start,finish){
    const {day,time}=local(t,zone)
    return p.days.includes(day)&&(start<finish?time>=start&&time<finish:time>=start||time<finish)
  }
  return active(p.zone,p.start,p.finish)&&(p.session!=='Overlap'||active('America/New_York',p.nyStart,p.nyEnd))
}
export function entrySession(t){
  const active=(zone,start,finish)=>{
    const {time}=local(t,zone)
    return time>=start&&time<finish
  }
  const london=active('Europe/London','08:00','17:00'),ny=active('America/New_York','08:00','17:00')
  return london&&ny?'London / NY':london?'London':ny?'New York':active('Asia/Tokyo','09:00','18:00')?'Tokyo':'Other'
}
