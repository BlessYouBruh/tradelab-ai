import {simulate,validate} from './simulator.mjs'
import {compile,series} from './rules.mjs'
const sum=x=>x.reduce((s,v)=>s+v,0)
const mean=x=>x.length?sum(x)/x.length:null
const pct=x=>Math.round(x*100)/100
const seed=s=>()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)
export function quantile(x,p){
  if(!x.length)return null
  const a=[...x].sort((a,b)=>a-b),i=(a.length-1)*p
  return a[Math.floor(i)]+(i%1)*(a[Math.ceil(i)]-a[Math.floor(i)])
}
export function riskPath(pnl,c){
  let balance=c.balance,peak=balance,dd=0,streak=0,longest=0,under=0,wait=0,failed=false,target=false
  for(const x of pnl){
    balance+=x;peak=Math.max(peak,balance)
    dd=Math.max(dd,100*(peak-balance)/peak)
    streak=x<0?streak+1:0;longest=Math.max(longest,streak)
    wait=balance<peak?wait+1:0;under=Math.max(under,wait)
    if(100*(c.balance-balance)>=c.balance*c.loss||dd>=c.dd)failed=true
    if(!failed&&100*(balance-c.balance)>=c.balance*c.goal)target=true
  }
  return {balance,dd,longest,under,failed,target}
}
function resample(xs,method,block,rng){
  const out=[]
  if(method==='Shuffle'){
    out.push(...xs)
    for(let i=xs.length-1;i>0;i--){
      const j=Math.floor((i+1)*rng())
      ;[out[i],out[j]]=[out[j],out[i]]
    }
  }else while(out.length<xs.length){
    const j=Math.floor(xs.length*rng()),length=method==='Blocks'?block:1
    for(let i=0;i<length&&out.length<xs.length;i++)out.push(xs[(j+i)%xs.length])
  }
  return out
}
export function monte(xs,c,progress=()=>{}){
  if(xs.length<2||c.method==='Blocks'&&xs.length<=c.block)return null
  const rng=seed(c.seed),ciRng=seed(c.seed^123456789),means=[]
  const dist={balance:[],dd:[],longest:[],under:[]}
  let failures=0,targets=0
  for(let i=0;i<c.count;i++){
    const path=riskPath(resample(xs,c.method,c.block,rng),c)
    for(const k of Object.keys(dist))dist[k].push(path[k])
    failures+=Number(path.failed);targets+=Number(path.target)
    if(xs.length>=Math.max(30,5*c.block)&&c.count>=500)means.push(mean(resample(xs,'Blocks',c.block,ciRng)))
    if(i%100===0)progress(i/c.count)
  }
  return {failures,targets,dist,ci:means.length?[quantile(means,.025),quantile(means,.975)]:null}
}
export function diagnostics(xs,curve,capital){
  const avg=mean(xs),variance=sum(xs.map(v=>(v-avg)**2))
  const ac=xs.length>=10&&variance?sum(xs.slice(1).map((v,i)=>(v-avg)*(xs[i]-avg)))/variance:null
  const gains=xs.filter(x=>x>0).sort((a,b)=>b-a)
  const returns=curve.map((x,i)=>x/(i?curve[i-1]:capital)-1)
  const m=mean(returns),sd=Math.sqrt(sum(returns.map(x=>(x-m)**2))/(returns.length-1))
  let peak=capital,dd=0
  for(const v of curve){peak=Math.max(v,peak);dd=Math.max(dd,1-v/peak)}
  return {expectancy:avg,n:xs.length,ac,top:gains.length?100*sum(gains.slice(0,3))/sum(gains):null,
    ratio:curve.length>1&&curve.every(x=>x>0)&&Number.isFinite(sd)&&sd>1e-12?m/sd:null,
    drawRatio:dd?(curve.at(-1)/capital-1)/dd:null,dd:100*dd,net:curve.length?curve.at(-1)-capital:null}
}
export const standard={train:180,test:60,embargo:1,window:'Rolling',count:1000,method:'Blocks',block:5,seed:42,balance:10000,loss:10,dd:10,goal:8,
  steps:3,width:20,budget:3000000,stress:2}
export function plan(n,c){
  for(const [k,min,max] of [['train',30,n],['test',5,n],['embargo',0,n],['count',10,10000],['seed',0,4294967295],['block',1,500],['steps',3,7],['width',1,30],['budget',1000,30000000],['stress',2,5]]){
    if(!Number.isInteger(c[k])||c[k]<min||c[k]>max)throw Error('Check '+k+' ('+min+'–'+max+')')
  }
  if(c.steps%2===0||!['Rolling','Expanding'].includes(c.window)||!['Shuffle','Blocks','Bootstrap'].includes(c.method)||
    ![c.balance,c.loss,c.dd,c.goal].every(x=>Number.isFinite(x)&&x>0)||c.loss>100||c.dd>100)throw Error('Choose odd grid size and valid positive thresholds')
  const windows=[]
  for(let a=c.train+c.embargo;a+c.test<=n;a+=c.test){
    windows.push({from:c.window==='Rolling'?a-c.embargo-c.train:0,cut:a-c.embargo,start:a,stop:a+c.test})
    if(windows.length>200)throw Error('Increase validation length · limit 200 windows')
  }
  if(!windows.length)throw Error('Reduce training or validation length')
  const cost=(c.steps**2+2)*sum(windows.map(w=>w.stop-w.from))+n*(c.steps**2+10)
  if(cost>c.budget||n>100000||n*c.count>50000000)throw Error('Budget exceeded · '+cost+' bar evaluations estimated. Reduce range, runs or grid, or increase budget.')
  return {windows,cost}
}
export function familyLimit(count){
  if(!Number.isSafeInteger(count)||count<1)throw Error('Invalid comparison family')
  return .05/count
}
export function grid(p,c){
  const values=Array.from({length:c.steps},(_,i)=>1+(i-(c.steps-1)/2)*c.width/100)
  return values.flatMap(a=>values.map(b=>({stop:+(p.stop*a).toFixed(8),target:+(p.target*b).toFixed(8)})))
}
function brief(r){
  return {ret:r.stats['Return %'],dd:r.stats['Max DD %'],trades:r.trades.length,cost:r.stats.Costs,exp:r.stats.Expectancy}
}
export function score(cell){return cell.trades<2?-Infinity:cell.ret-cell.dd}
export function neighbors(i,n){
  return [i-n,i+n,i%n?i-1:-1,i%n<n-1?i+1:-1].filter(x=>x>=0&&x<n*n)
}
function choose(cells,n){
  let best=-Infinity,selected=-1
  cells.forEach((cell,i)=>{
    const local=neighbors(i,n).map(j=>score(cells[j]))
    if(local.some(x=>!Number.isFinite(x)))return
    const value=(score(cell)+mean(local))/2
    if(value>best){best=value;selected=i}
  })
  return selected
}
function prepare(rows,p,warm){
  validate(p)
  const {signals}=compile(rows,p,warm),atr=series(rows,'ATR',p.atr)
  if([p.stopMode,p.targetMode].includes('ATR')&&!Number.isFinite(atr[warm-2]))throw Error('Training window too short for ATR')
  return (a,b,patch={},shock={})=>simulate(rows,{...p,...patch},a,b,signals,atr,shock)
}
function stressTests(exec,p,a,b,c){
  const k=c.stress
  const fee=p.fee*k,spread=p.spread*k,slip=p.slip*k+.05*(k-1)
  if(fee>=100||spread/2+slip>=100)throw Error('Stress costs exceed usable price range')
  return [['Baseline'],['Commission',{fee}],['Spread',{spread}],['Slippage',{slip}],['Delayed',{}, {delay:k-1}],
    ['Stop gaps',{}, {gap:.01*(k-1)}],['Missed bars',{}, {skip:3}],['Cooldown',{cooldown:p.cooldown+k}],
    ['Combined',{fee,spread,slip,cooldown:p.cooldown+k},{delay:k-1,skip:3,gap:.01*(k-1)}]]
    .map(([name,patch,shock])=>({name,...brief(exec(a,b,patch,shock))}))
}
export function experiment(rows,p,c,other,progress=()=>{}){
  const n=rows.length,{windows,cost}=plan(n,c),dev=Math.floor(n*.75)
  const exec=prepare(rows,p,Math.min(dev,c.train)),variants=grid(p,c)
  for(const patch of variants)validate({...p,...patch})
  const alt=other?prepare(rows,other,Math.min(dev,c.train)):null
  const pnl=[],curve=[],segments=[],fills=[]
  let carry=0
  for(const [i,w] of windows.entries()){
    // Compiled signals are causal. Only trades closed within this training slice enter the selector.
    const train=variants.map(v=>brief(exec(w.from,w.cut,v)))
    const pick=choose(train,c.steps)
    const result=exec(w.start,w.stop,pick<0?{}:variants[pick])
    const baseline=brief(exec(w.start,w.stop))
    const alternative=alt?brief(alt(w.start,w.stop)):null
    segments.push({...w,pick,train,baseline,alternative,test:brief(result)})
    for(const t of result.trades){pnl.push(t.pnl);fills.push(t)}
    for(const x of result.curve)curve.push(x+carry)
    carry+=result.curve.at(-1)-p.capital
    progress(.55*(i+1)/windows.length)
  }
  const sweep=variants.map((v,i)=>{
    progress(.55+.15*i/variants.length)
    return {...v,...brief(exec(dev,n,v))}
  })
  for(const [i,cell] of sweep.entries()){
    const near=neighbors(i,c.steps).map(j=>sweep[j].ret)
    cell.avg=mean(near)
    cell.fragile=cell.ret>0&&cell.ret>Math.max(...near)&&cell.avg<cell.ret/2
  }
  const devStats=brief(exec(0,dev)),validation=brief(exec(dev,n))
  const stress=stressTests(exec,p,dev,n,c)
  const first=rows[dev].o,last=rows.at(-1).c,f=p.fee/100,sl=(p.slip+p.spread/2)/100
  const benchmark=100*(last*(1-sl)*(1-f)/(first*(1+sl)*(1+f))-1)
  const mc=monte(pnl,c,x=>progress(.7+.29*x))
  const stats=diagnostics(pnl,curve,p.capital)
  const strata={}
  const byTime=new Map(rows.map((b,i)=>[b.t,i]))
  for(const t of fills){
    const b=rows[byTime.get(t.signal)]
    for(const key of [t.side,'Session '+t.session,(b.h-b.l)/b.c>=.02?'Signal range ≥2%':'Signal range <2%']){
      const g=strata[key]??={n:0,net:0}
      g.n++;g.net+=t.pnl
    }
  }
  const observations=[...Object.entries(strata).map(([key,g])=>key+' · '+g.n+' trades · mean $'+pct(g.net/g.n))]
  if(stats.n>=30&&Math.abs(stats.ac)>.2)observations.push('Trade lag-one correlation '+pct(stats.ac)+' exceeds 0.2 in magnitude. Treat independent resampling with caution.')
  if(stats.n<30)observations.push('Limited sample · '+stats.n+' forward trades, below the 30-trade diagnostic threshold.')
  if(stats.top>50)observations.push('Concentration · three largest gains account for '+pct(stats.top)+'% of positive P&L.')
  if(stats.dd>=c.dd)observations.push('Forward drawdown '+pct(stats.dd)+'% reached the '+c.dd+'% research threshold.')
  if(devStats.exp!=null&&validation.exp!=null)observations.push('Original expectancy · $'+pct(devStats.exp)+' development → $'+pct(validation.exp)+' validation.')
  const middle=Math.floor(pnl.length/2)
  if(middle)observations.push('Forward expectancy by trade half · $'+pct(mean(pnl.slice(0,middle)))+' → $'+pct(mean(pnl.slice(middle)))+'.')
  const costs=sum(fills.map(t=>t.cost))
  if(costs>0&&costs>=Math.abs(carry))observations.push('Execution costs match or exceed the magnitude of net forward P&L.')
  if(alt)observations.push('Comparison beat the unchanged draft in '+segments.filter(w=>w.alternative.ret>w.baseline.ret).length+' of '+segments.length+' forward windows.')
  observations.push('Forward trading costs $'+pct(costs)+' vs net $'+pct(carry)+'. Combined stress on validation returned '+pct(stress.at(-1).ret)+'%.')
  observations.push(sweep.filter(v=>v.fragile).length+' isolated positive peaks in '+variants.length+' validation configurations. Searching more variants increases selection bias.')
  if(rows.at(-1).t-rows[0].t<3*365*86400000)observations.push('Included history spans less than three years · '+n+' bars.')
  return {segments,cost,curve,devStats,validation,sweep,stats,mc,observations,stress,benchmark}
}
