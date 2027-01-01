import {standard,grid,plan,quantile,familyLimit} from './quant.mjs'
import {registry,calculator} from './futures.mjs'
import {validate} from './simulator.mjs'
import {end} from './frames.mjs'
const el=id=>document.getElementById(id)
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:3}):'—'
const status=s=>el('labStatus').textContent=s
function add(parent,type,text=''){
  const child=document.createElement(type)
  child.textContent=text;parent.append(child)
  return child
}
function table(parent,heads,rows){
  const box=add(parent,'div');box.className='tablewrap'
  const tab=add(box,'table'),head=add(tab,'tr')
  for(const h of heads)add(head,'th',h)
  for(const row of rows){
    const tr=add(tab,'tr')
    for(const x of row)add(tr,'td',typeof x==='string'?x:fmt(x))
  }
  return tab
}
function detail(parent,title){
  const box=add(parent,'details')
  add(box,'summary',title)
  return box
}
function graph(parent,xs,caption,hist=false){
  add(parent,'p',caption)
  const canvas=add(parent,'canvas')
  canvas.width=900;canvas.height=175
  canvas.setAttribute('aria-label',caption)
  const ctx=canvas.getContext('2d')
  const lo=xs.reduce((a,b)=>Math.min(a,b),Infinity),hi=xs.reduce((a,b)=>Math.max(a,b),-Infinity)
  ctx.strokeStyle=ctx.fillStyle='#56d6b5';ctx.lineWidth=2;ctx.font='17px system-ui'
  ctx.fillText(fmt(lo)+' to '+fmt(hi),12,22)
  if(hist){
    const bins=Array(20).fill(0)
    for(const x of xs)bins[Math.min(19,Math.floor(20*(x-lo)/(hi-lo||1)))]++
    const top=Math.max(...bins)
    bins.forEach((v,i)=>ctx.fillRect(12+i*44,164,40,-120*v/top))
  }else{
    xs.forEach((x,i)=>ctx.lineTo(12+875*i/(xs.length-1),158-115*(x-lo)/(hi-lo||1)))
    ctx.stroke()
  }
}
const log=new Promise((ok,fail)=>{
  const r=indexedDB.open('tradelab.experiments',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('log',{keyPath:'id'})
  r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)
})
export async function priorGridSize(hash){
  const ids=(await record('getAllKeys')).filter(k=>k.endsWith(hash)&&!k.startsWith('Report '))
  let count=0
  for(const id of ids)count+=(await record('get',id)).grid.length
  return count
}
async function record(method,value){
  const db=await log
  return new Promise((ok,fail)=>{
    const tx=db.transaction('log',method==='add'?'readwrite':'readonly')
    const req=tx.objectStore('log')[method](value)
    tx.oncomplete=()=>ok(req.result);tx.onabort=()=>fail(tx.error)
  })
}
let selected
function render(entry){
  selected=entry;el('exportLab').disabled=false
  const root=el('evidence')
  root.replaceChildren()
  const {p,c,result:r,meta,prior}=entry
  add(root,'h3',p.name+' · '+meta.venue+' · '+p.symbol+' · '+p.minutes+' min')
  add(root,'p',entry.id+' · '+entry.profile+'\n'+meta.hash+'\n'+entry.grid.length+' grid settings · '+prior+' earlier logged searches on this sample · '+(entry.exposed?'Overlapping holdout previously exposed':'No local overlapping exposure found')+' · final 20% excluded')
  if(!r){add(root,'p',entry.error||'Attempt logged. No completed results.');return}
  const {stats:s,segments,mc}=r
  const wins=segments.filter(w=>w.test.ret>w.baseline.ret).length
  add(root,'p','Forward · '+segments.length+' windows · '+s.n+' trades · net $'+fmt(s.net)+' · max drawdown '+fmt(s.dd)+'%\nTraining selection beat the unchanged draft in '+wins+' windows. WAIT · research only.')
  graph(root,r.curve,'Sequential forward equity · USD · fixed starting capital per window, cumulative P&L')
  const windows=detail(root,'Training and forward results')
  table(windows,['Forward bars','Training bars','Stop / target','Train %','Forward %','Draft %','Comparison %','Trades','DD %','Costs $'],segments.map(w=>{
    const choice=r.sweep[w.pick]
    return [w.start+'–'+(w.stop-1),w.from+'–'+(w.cut-1),choice?choice.stop+' / '+choice.target:'Draft fallback',w.train[w.pick]?.ret,w.test.ret,w.baseline.ret,w.alternative?.ret,w.test.trades,w.test.dd,w.test.cost]
  }))
  add(windows,'p','Zero-based indices. Comparison '+(entry.otherId||'not selected')+'. Each slice starts flat and liquidates at its end. Past-only indicators stay warm. Embargo bars do not contribute selection returns.')
  const diagnostic=detail(root,'Statistical diagnostics and benchmarks')
  table(diagnostic,['Draft','Return %','Trades','Expectancy $','DD %','Costs $'],[['Development',r.devStats],['Validation',r.validation]].map(([k,v])=>[k,v.ret,v.trades,v.exp,v.dd,v.cost]))
  add(diagnostic,'p','Validation reference · flat 0% · unlevered long underlying '+fmt(r.benchmark)+'% with round-trip friction, full allocation, no financing. Exposure may differ.\nForward expectancy $'+fmt(s.expectancy)+' · net trade lag-one correlation '+fmt(s.ac)+' · top three share of gains '+fmt(s.top)+'%\nPer-bar mean / sample SD '+fmt(s.ratio)+' · total return / max drawdown '+fmt(s.drawRatio)+'. No annualization. Undefined ratios show —.')
  const trials=entry.familySize||entry.grid.length
  add(diagnostic,'p','Exploratory tests only. No significance claim. Across '+trials+' logged grid attempts on this sample, a 5% Bonferroni budget implies '+familyLimit(trials).toPrecision(3)+' per test if valid p-values existed. No p-values are claimed. Other research choices add selection risk.')
  const dist=detail(root,'Monte Carlo · conditional scenarios')
  if(mc){
    const names={balance:'Ending USD',dd:'Maximum DD %',longest:'Loss streak',under:'Longest underwater (trades)'}
    table(dist,['Outcome','5th','Median','95th'],Object.entries(mc.dist).map(([k,x])=>[names[k],...([.05,.5,.95].map(q=>quantile(x,q)))]))
    graph(dist,mc.dist.balance,'Ending balance distribution · 20 equal-width bins',true)
    add(dist,'p',c.method+' · seed '+c.seed+' · '+mc.failures+' / '+c.count+' crossed a failure threshold · '+mc.targets+' / '+c.count+' hit target before failure.\n'+(mc.ci?'Approximate 95% circular block bootstrap interval for mean trade P&L · $'+fmt(mc.ci[0])+' to $'+fmt(mc.ci[1]):'Expectancy interval withheld for small sample or simulation count.'))
    add(dist,'p','Fixed historical dollar outcomes in exit order. Paths continue after threshold hits. Shuffle preserves total P&L. Bootstrap assumes exchangeable trades. Circular blocks preserve short runs, assuming a stable distribution. Changes of regime, overlapping positions and selection can invalidate these estimates. No real-world probability is inferred.')
  }else add(dist,'p','Too few trades for the selected resampling method.')
  const heat=detail(root,'Validation heatmap · '+r.sweep.length+' settings')
  add(heat,'p','Stop ↓ / target → · each cell shows return %, drawdown %, trades, costs in USD and neighboring mean return %. A star flags a positive local peak with neighboring mean below half its return.')
  const tab=table(heat,['Stop',...r.sweep.slice(0,c.steps).map(v=>v.target)],[])
  for(let i=0;i<r.sweep.length;i+=c.steps){
    const tr=add(tab,'tr');add(tr,'th',r.sweep[i].stop)
    for(const v of r.sweep.slice(i,i+c.steps)){
      const cell=add(tr,'td',fmt(v.ret)+'%'+(v.fragile?' ★':'')+' / '+fmt(v.dd)+'% · '+v.trades+' · $'+fmt(v.cost)+' · '+fmt(v.avg)+'%')
      cell.className=v.ret>0?'positive':v.ret<0?'negative':''
    }
  }
  add(heat,'p','Training score averages the center and adjacent mean of return minus drawdown in percentage points. Each needs two trades or more. No eligible region falls back to the draft. Validation is diagnostic only.')
  const stress=detail(root,'Execution stress · validation')
  table(stress,['Scenario','Return %','DD %','Trades','Cost $'],r.stress.map(v=>[v.name,v.ret,v.dd,v.trades,v.cost]))
  add(stress,'p','Severity '+c.stress+'× fees and spread, slippage multiplied plus '+fmt((c.stress-1)*.05)+' percentage points. Delay '+(c.stress-1)+' bars. Skip entry bars divisible by three, add '+c.stress+' cooldown bars and worsen observed stop gaps by '+(c.stress-1)+'%. Stop first throughout.')
  add(root,'h3','Observed results')
  add(root,'p',r.observations.join('\n'))
  add(root,'h3','Hypotheses to test')
  add(root,'p','Test the unchanged rules on fresh dates. Compare weaker session and range groups with matched costs, then check whether differences persist across windows.')
  add(root,'p','Validated findings · none independently established.\nUnsupported conclusions · future profit, challenge success or a live trading edge.')
  add(detail(root,'Frozen inputs and assumptions'),'p',JSON.stringify({c,p,comparison:entry.other},null,2))
}
export function setupLab(api){
  registry(el('contracts'))
  calculator(el('contracts'))
  const titles={train:'Training bars',test:'Forward bars',embargo:'Embargo bars',method:'Resampling',count:'Simulations',block:'Block length in trades',seed:'Seed',balance:'Scenario USD',loss:'Loss %',dd:'Drawdown %',goal:'Target %',steps:'Grid width (3, 5, 7)',width:'Step % of draft',budget:'Bar evaluation budget',stress:'Stress severity (2–5)'}
  for(const [k,title] of Object.entries(titles)){
    const field=add(el('quantFields'),'label',title)
    const input=add(field,k==='method'?'select':'input')
    if(k==='method')for(const s of ['Blocks','Bootstrap','Shuffle'])input.add(new Option(s,s))
    else input.type='number'
    input.id='q'+k;input.value=standard[k]
  }
  async function history(){
    const keys=await record('getAllKeys')
    el('experiments').replaceChildren(new Option('Choose an experiment',''))
    for(const k of keys.reverse())el('experiments').add(new Option(k,k))
    return keys
  }
  const error=e=>status(e.message)
  history().catch(error)
  el('experiments').onchange=async e=>{if(e.target.value)render(await record('get',e.target.value))}
  el('exportLab').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(selected)],{type:'application/json'}))
    link.download='tradelab-experiment.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  let job,epoch=0
  const cancel=()=>{epoch++;if(job){job.terminate();job=null;status('Cancelled · attempted grid retained');el('analyze').disabled=false;el('abortLab').disabled=true}}
  el('abortLab').onclick=cancel
  window.addEventListener('datasetchange',cancel)
  el('analyze').onclick=async()=>{
    try{
      const token=++epoch
      const meta=api.identify(),p=validate(api.draft())
      if(!meta||meta.symbol!==p.symbol||meta.minutes!==p.minutes)throw Error('Select matching history and custom draft first.')
      const c=Object.fromEntries(Object.entries(standard).map(([k,v])=>[k,typeof v==='number'?Number(el('q'+k).value):el('q'+k).value]))
      const n=Math.floor(meta.count*.8),rows=api.bars().slice(0,n),from=api.bars()[n].t
      const {cost}=plan(n,c)
      const otherId=el('compare').value
      const other=otherId?(await api.store('profiles','get',otherId)).p:null
      if(other&&Object.keys(p).some(k=>!['name','description','rules','stop','target','trail','even','atr','stopMode','targetMode'].includes(k)&&JSON.stringify(p[k])!==JSON.stringify(other[k])))throw Error('Match instrument, sessions, risk sizing and execution assumptions before comparison.')
      el('analyze').disabled=true
      el('quantProgress').value=0
      meta.hash=await api.fingerprint(rows)
      const profile=await api.version(p)
      const keys=await history()
      const exposed=(await api.store('exposure','getAll')).some(x=>x.venue===meta.venue&&x.symbol===meta.symbol&&x.to>=from&&x.from<end(meta.to,p.minutes))
      const id=new Date().toISOString()+' '+crypto.randomUUID()+' '+meta.hash
      const entry={id,meta,p,c,profile,otherId,other,grid:grid(p,c),exposed,prior:keys.filter(k=>k.endsWith(meta.hash)&&!k.startsWith('Report ')).length,app:'1.0.0-beta.1'}
      entry.familySize=entry.grid.length
      for(const k of keys.filter(k=>k.endsWith(meta.hash)&&!k.startsWith('Report ')))entry.familySize+=(await record('get',k)).grid.length
      await record('add',entry)
      await history()
      if(token!==epoch){el('analyze').disabled=false;status('Dataset changed · restart analysis');return}
      el('abortLab').disabled=false
      const worker=job=new Worker(new URL('./quant-worker.mjs',import.meta.url),{type:'module'})
      const finish=()=>{worker.terminate();job=null;el('analyze').disabled=false;el('abortLab').disabled=true}
      const memory=()=>performance.memory?' · JS heap ~'+Math.round(performance.memory.usedJSHeapSize/1048576)+' MiB':' · heap unavailable'
      status('Training… '+cost+' estimated bar evaluations'+memory())
      worker.onerror=e=>{finish();error(e)}
      worker.onmessage=async({data:x})=>{
        if(job!==worker)return
        if(x.progress!=null){el('quantProgress').value=x.progress;return}
        worker.terminate()
        if(x.error){finish();status(x.error);return}
        try{
          const full={...entry,...x,id:'Report '+id}
          await record('add',full)
          await history();await api.lists()
          el('experiments').value=full.id
          el('quantProgress').value=1
          render(full)
          status('Completed in '+fmt(x.elapsed)+' ms worker time'+memory()+' · draft unchanged')
        }catch(e){error(e)}finally{finish()}
      }
      worker.postMessage({rows,p,c,other})
    }catch(e){el('analyze').disabled=false;error(e)}
  }
}
