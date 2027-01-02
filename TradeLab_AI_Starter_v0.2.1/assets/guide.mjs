import {scenario} from './limits.mjs'
import {saved as firmSaved} from './firms.mjs'
import {plot} from './plot.mjs'
import {hosted} from './policy.mjs'
import {stamp,dayKey} from './clock.mjs'
import {setupPaper} from './paper-ui.mjs'
import {setupHealth} from './health-ui.mjs'
import {home} from './simple-ui.mjs'
import {setupSearch} from './search-ui.mjs'
import {guidedApi as api} from './studio.mjs'
import {setupRisk} from './risk.mjs'
import {bounds,read,sync} from './database.mjs'
import {profile,checkProfile,batch} from './challenge.mjs'
import {templates,strategy,explain,suggestions,verdict} from './guided.mjs'
import {grid,standard,quantile,familyLimit} from './quant.mjs'
import {missing,label,end,roll} from './frames.mjs'
const el=id=>document.getElementById(id)
const say=(id,text)=>el(id).textContent=text
const val=k=>el(k).value
const num=k=>val(k)===''?NaN:Number(val(k))
const date=stamp
const money=x=>x.toLocaleString('en-US',{style:'currency',currency:'USD'})
const get=k=>{try{return JSON.parse(localStorage.getItem('guide.'+k))}catch{return null}}
function save(k,v){try{localStorage.setItem('guide.'+k,JSON.stringify(v))}catch{say('guideFeedback','Browser preferences unavailable.')}}
function node(parent,type,text){
  const x=document.createElement(type)
  x.textContent=text;parent.append(x)
  return x
}
el('marketPanel').insertAdjacentHTML('beforebegin',home)
for(const b of document.querySelectorAll('.guided [data-go]'))b.onclick=()=>showView(b.dataset.go)
const pages={overview:'Dashboard',live:'Live Market',strategy:'My Strategy',research:'Research',prop:'Prop Firm',settings:'Settings'}
const titles=navButtons.map(b=>b.textContent)
function mode(){
  const simple=val('mode')==='simple'
  document.body.classList.toggle('simple',simple)
  navButtons.forEach((b,i)=>b.textContent=simple?pages[b.dataset.view]||titles[i]:titles[i])
  const current=navButtons.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.view
  showView(simple&&!pages[current]?'overview':current)
  save('mode',val('mode'))
}
el('mode').value=get('mode')==='advanced'?'advanced':'simple'
el('mode').onchange=mode
mode();setupRisk()
function market(){
  say('homePrice',el('ticker').textContent)
  say('homeFeed',el('connection').textContent)
  say('homeCoverage',el('coverage').textContent)
}
for(const k of ['ticker','connection','coverage'])new MutationObserver(market).observe(el(k),{childList:true})
market()
let path='mine',latest,prepared,task,revision=0
const inputs=['guideName','guideSource','guideFrame','lookback','buyRule','sellRule','guideSize','guideCapital','guideStop','guideReward','guideCooldown']
function capture(ids){return Object.fromEntries(ids.map(k=>[k,val(k)]))}
function restore(values,allowed=inputs){for(const [key,value] of Object.entries(values||{}))if(allowed.includes(key)&&(typeof value==='string'||Number.isFinite(value)))el(key).value=value}
export function config(){
  const [venue,symbol='Synthetic']=val('guideSource').split(' ')
  return {venue,symbol,name:val('guideName'),minutes:num('guideFrame'),entry:val('buyRule'),exit:val('sellRule'),period:num('lookback'),
    size:num('guideSize'),capital:num('guideCapital'),stop:num('guideStop'),reward:num('guideReward'),cooldown:num('guideCooldown')}
}
function estimate(){
  const demo=val('guideSource')==='Synthetic'
  if(demo)el('guideFrame').value='1440'
  el('guideFrame').disabled=demo
  const g=config()
  if(hosted&&!demo){say('planData','Saved market unavailable here. Choose Synthetic demo explicitly for a new study.');return}
  const count=g.venue==='Kraken'?719:g.minutes===60?8760:g.minutes===240?10956:1826
  say('planData',demo?'Synthetic example · 1,826 generated daily candles. No market claims.':
    g.venue+' · '+g.symbol+' · up to '+count.toLocaleString()+' recent candles (~'+(count*180/1048576).toFixed(2)+' MiB). Analyze Strategy requests missing data directly from '+g.venue+' and saves it in this browser. Use only where permitted.')
  save('draft',capture(inputs))
}
function setPath(next){
  path=next
  for(const b of el('pathsGuide').children)b.setAttribute('aria-pressed',String(b.value===path))
  el('templateChoices').hidden=path!=='template'
  el('saveGuided').hidden=path==='discover'
  el('guidedRules').hidden=path==='discover'
  say('pathHelp',path==='discover'?'Compare three fixed ideas on identical dates. This search does not invent new rules or prove an edge.':path==='mine'?'Choose the closest supported buy and sell rules. You control the exit and risk limits.':'Choose an editable example. These rules are for research only.')
  say('guideFeedback','')
}
function template(name){
  const t=templates[name]
  restore({guideName:name+' demonstration',buyRule:t.entry,sellRule:t.exit,lookback:t.period})
  estimate()
}
for(const b of el('pathsGuide').children)b.onclick=()=>{setPath(b.value);if(path==='template')template('Trend')}
for(const b of el('templateChoices').children)b.onclick=()=>template(b.textContent)
for(const key of inputs)el(key).oninput=estimate
restore(get('draft'));estimate();setPath('mine')
el('begin').onclick=()=>{setPath('mine');showView('strategy')}
el('discoverGuide').onclick=()=>{setPath('discover');showView('strategy')}
const db=new Promise((ok,fail)=>{
  const req=indexedDB.open('tradelab.guided',3)
  req.onupgradeneeded=()=>{for(const key of ['versions','attempts','reports','searches','outcomes','health'])if(!req.result.objectStoreNames.contains(key))req.result.createObjectStore(key,{keyPath:'id'})}
  req.onerror=()=>fail(req.error);req.onsuccess=()=>ok(req.result)
})
export async function log(table,method,value){
  const tx=(await db).transaction(table,['add','delete'].includes(method)?'readwrite':'readonly')
  return new Promise((ok,fail)=>{
    const req=tx.objectStore(table)[method](value)
    tx.oncomplete=()=>ok(req.result);tx.onabort=()=>fail(tx.error)
  })
}
const id=name=>new Date().toISOString()+' '+name+' '+crypto.randomUUID()
async function menu(key,table){
  const all=(await log(table,'getAllKeys')).reverse()
  const box=el(key)
  box.replaceChildren(new Option('Choose a saved copy',''))
  for(const k of all)box.add(new Option(k.slice(0,-37),k))
  return all
}
const safe=fn=>async()=>{try{await fn()}catch(e){say('guideFeedback',e.message)}}
async function saveCopy(){
  const p=strategy(config())
  const key=id(p.name)
  await log('versions','add',{id:key,inputs:capture(inputs),p})
  await api.version(p);await api.lists()
  await menu('savedGuides','versions')
  el('savedGuides').value=key
  say('guideFeedback','Saved a new copy. Earlier versions are unchanged.')
}
el('saveGuided').onclick=safe(saveCopy)
el('editGuide').onclick=safe(async()=>{
  const copy=await log('versions','get',val('savedGuides'))
  if(!copy)throw Error('Choose a version first.')
  restore(copy.inputs);setPath('mine');estimate()
})
function range(g){
  const step=g.minutes*60000,limit=g.minutes===60?8760:g.minutes===240?10956:1826
  const [,last]=bounds(g,'','')
  return [last-(g.venue==='Kraken'?718:limit-1)*step,last]
}
function coverage(meta){
  return meta.venue+' · '+meta.symbol+' · '+label(meta.minutes)+' · '+meta.count.toLocaleString()+' closed candles · '+date(meta.from)+' to '+date(meta.to)
}
async function prepare(g,signal,progress,existing){
  const source={symbol:g.symbol,venue:g.venue,minutes:g.minutes}
  const [first,last]=existing?[existing.from,existing.to]:g.periodRange||range(g)
  let rows
  if(g.symbol==='Synthetic')rows=syntheticFixture().filter(b=>!g.periodRange||b.t>=first&&b.t<=last)
  else{
    if(hosted)throw Error('Hosted demo only. Choose Synthetic demo to run a new study.')
    rows=await read(source,first,last)
    const needed=(last-first)/(g.minutes*60000)+1
    if(rows.length!==needed){
      if(existing)throw Error('The original candles are unavailable. Run a new analysis on the selected market.')
      if(!confirm('Retrieve missing '+g.symbol+' candles from '+g.venue+'? Up to '+needed.toLocaleString()+' bars. Your selection and IP address will be visible to the exchange.'))throw Error('Download declined. No other market was substituted.')
      rows=await sync(source,first,last,signal,progress)
    }
    if(rows.length!==needed)throw Error('Only '+rows.length+' of '+needed+' requested candles are available. Choose another interval or inspect coverage in Advanced.')
  }
  signal.throwIfAborted()
  if(rows.length<300||missing(rows,g.minutes))throw Error('Insufficient data. At least 300 consecutive closed candles are needed.')
  const meta={...source,from:rows[0].t,to:rows.at(-1).t,count:rows.length}
  const sample=rows.slice(0,Math.floor(rows.length*.8))
  meta.hash=await api.fingerprint(sample)
  if(existing&&meta.hash!==existing.hash)throw Error('Saved prices changed. Start a new comparison on matching data.')
  return {meta,rows:sample,holdout:rows[sample.length].t}
}
function showBusy(busy,prop){
  el('researchProgress').hidden=!busy||prop
  el('stopChallenge').hidden=!busy||!prop
  for(const k of ['demoNow','guideAnalyze','testChanges','simulateChallenge','guideHistory'])el(k).disabled=busy
}
function cancel(){
  if(!task)return
  task.abort()
  say(task.prop?'propMessage':'researchNote','Cancelled. Previously saved versions remain available.')
  if(!task.prop)say('guideVerdict','Not evaluated')
  task=null;showBusy(false)
}
el('stopGuide').onclick=el('stopChallenge').onclick=cancel
async function execute(input,signal,progress){
  signal.throwIfAborted()
  const worker=new Worker(new URL('./guide-worker.mjs',import.meta.url),{type:'module'})
  try{return await new Promise((ok,fail)=>{
    signal.addEventListener('abort',()=>fail(signal.reason),{once:true})
    worker.onerror=e=>fail(Error(e.message||'Unable to start research worker.'))
    worker.onmessage=({data:d})=>{
      if(d.error)fail(Error(d.error))
      else if(d.progress!=null)progress(d.text,d.progress)
      else ok(d)
    }
    worker.postMessage(input)
  })}finally{worker.terminate()}
}
function fieldsFor(g){
  return {guideSource:g.symbol==='Synthetic'?'Synthetic':g.venue+' '+g.symbol,guideFrame:g.minutes,guideName:g.name,lookback:g.period,buyRule:g.entry,sellRule:g.exit,guideSize:g.size,guideCapital:g.capital,guideStop:g.stop,guideReward:g.reward,guideCooldown:g.cooldown||0}
}
let guidedChart
function showBars(sample){
  const box=el('guideBars'),scale=el('guideScale')
  box.hidden=!sample
  if(!sample){window.dispatchEvent(new CustomEvent('researchbars'));guidedChart?.set([]);scale.onchange=null;return}
  const {meta,rows}=sample
  window.dispatchEvent(new CustomEvent('researchbars',{detail:{...sample,entry:latest}}))
  const intervals=[meta.minutes,...[60,240,1440,43200].filter(m=>m>meta.minutes&&m%meta.minutes===0)]
  scale.replaceChildren(...intervals.map(m=>new Option(label(m),m)))
  guidedChart??=plot(el('guideFigure'))
  const draw=()=>{
    const candles=roll(rows,meta.minutes,+scale.value)
    guidedChart.set(candles)
    say('guideBarCount',meta.venue+' · '+meta.symbol+' · '+candles.length+' complete candles. Final 20% excluded. Display only. Strategy timing stays at '+label(meta.minutes)+'.')
    if(box.open)requestAnimationFrame(()=>guidedChart.chart.timeScale().fitContent())
  }
  scale.onchange=draw
  box.ontoggle=()=>{if(box.open)guidedChart?.chart.timeScale().fitContent()}
  draw()
}
function showCoverage(entry){
  const {meta,plans}=entry
  say('homeData',coverage(meta))
  say('researchNote',plans[0].name+' · '+coverage(meta)+'\n'+(meta.symbol==='Synthetic'?'Synthetic exercise only. ':'')+'Exploratory. Final 20% excluded.'+(entry.exposed?' These dates overlap previously viewed final results.':''))
}
window.addEventListener('displayzone',()=>{if(latest&&!task)showCoverage(latest)})
function report(entry){
  if(val('propSource')==='guide'&&latest?.id!==entry.id){
    el('survival').replaceChildren()
    say('propMessage','');say('homeProp','Challenge not evaluated')
  }
  latest=entry
  window.dispatchEvent(new Event('guidedchange'))
  const {meta,plans,results,kind}=entry
  const original=results[0].report
  const root=el('guideResults')
  root.replaceChildren()
  const state=verdict(original)
  say('guideVerdict',state)
  say('homeVerdict',state)
  say('homeStrategy',plans[0].name+' · '+meta.symbol)
  say('homeData',coverage(meta))
  say('homeRisk',money(plans[0].capital)+' simulated · '+plans[0].size+'% intended risk per trade')
  say('nextStep',state==='Insufficient data'?'Collect more observations before changing the strategy.':'Read the evidence in Research before testing a change.')
  showCoverage(entry)
  const stats=node(root,'div','');stats.className='metrics'
  for(const [k,v] of [['Validation return',original.validation.ret.toFixed(2)+'%'],['Forward trades',original.stats.n],['Worst forward decline',original.stats.dd.toFixed(1)+'%'],['Validation costs',money(original.validation.cost)]]){
    const box=node(stats,'div','');box.className='metric';node(box,'span',k);node(box,'strong',v)
  }
  if(results.length>1){
    node(root,'h3',kind==='discovery'?'Three demonstration ideas':'Original and proposed changes')
    node(root,'p','Same dates and costs. More comparisons increase the chance of a lucky result. No automatic changes.')
    results.forEach(({report:r},i)=>{
      const card=node(root,'div','');card.className='alternative'
      node(card,'strong',plans[i].name)
      const wins=r.segments.filter((w,j)=>w.baseline.ret>original.segments[j].baseline.ret).length
      node(card,'p',(entry.reasons?.[i]||'')+' Validation return '+r.validation.ret.toFixed(2)+'% · '+r.validation.trades+' trades · drawdown '+r.validation.dd.toFixed(2)+'%.'+(i?' Beat the first fixed rule in '+wins+' of '+r.segments.length+' later periods.':''))
      if(i||kind==='discovery'){
        const adopt=node(card,'button','Use this copy')
        adopt.className='secondary'
        adopt.onclick=safe(async()=>{
          if(!confirm('Use this version as your editable draft? Your original saved result will remain unchanged.'))return
          restore(fieldsFor(entry.configs[i]));setPath('mine');estimate();await saveCopy();showView('strategy')
        })
      }
    })
  }
  for(const [question,answer] of explain(original)){
    node(root,'h3',question);node(root,'p',answer)
  }
  const details=node(root,'details','')
  node(details,'summary','How we checked this')
  const mc=original.mc
  node(details,'p','Across '+entry.trials+' settings, a 5% family error budget allows '+(100*familyLimit(entry.trials)).toPrecision(3)+'% per comparison. No independent significance test was performed. Changes remain exploratory.')
  const {train,test,embargo,seed}=results[0].options
  node(details,'p','Rolling training length '+train+' candles, '+embargo+' skipped, then '+test+' tested. Random seed '+seed+'. Costs per side '+plans[0].fee+'% fees and '+plans[0].slip+'% slippage. Stop '+plans[0].stop+'%, target '+plans[0].target+' times risk. Entry cooldown '+plans[0].cooldown+' candles.')
  node(details,'p','Earlier 60% for development, next 20% for validation. Forward windows select settings using only past data. The decline is measured on the joined forward equity path. Sessions and daily grouping depend on candle times. Signals with range ≥2% are grouped separately.\n'+
    (mc?mc.failures+' of 1,000 resampled paths hit a 10% loss or drawdown threshold, assuming repeated blocks of five trades. This is not a prediction.':'Too few trades for a five-trade block resampling exercise.')+
    '\n'+entry.trials+' logged settings for this sample including prior guided attempts. No significance claim. Fees and slippage are charged on both sides. Status labels are screening rules, never approval for trading.')
  el('testChanges').hidden=false
  el('guideHistory').value=entry.id
}
async function analyze(kind){
  if(task)return
  const controlled=task=new AbortController(),signal=controlled.signal
  const prior=latest
  const guided=config()
  let configs=[guided],reasons=[]
  if(kind==='demo')configs=[{...guided,venue:'Synthetic',symbol:'Synthetic',minutes:1440,...templates.Trend,name:'Trend demonstration',cooldown:0,capital:10000,size:1,stop:2,reward:2}]
  if(kind==='discovery')configs=Object.entries(templates).map(([name,t])=>({...guided,...t,name:name+' demonstration'}))
  if(kind==='changes'){
    const edits=suggestions(prior.plans[0],prior.results[0].report)
    reasons=['Original.',...edits.map(e=>e.why)]
    configs=[prior.configs[0],...edits.map(({p})=>({...prior.configs[0],stop:p.stop,reward:p.target,cooldown:p.cooldown,name:p.name}))]
  }
  const progress=(text,v=0)=>{if(!signal.aborted){say('researchNote',text);el('workDone').value=v}}
  try{
    showView('research');showBusy(true,false)
    showBars(null)
    el('guideResults').replaceChildren();el('testChanges').hidden=true
    const plans=configs.map(strategy)
    say('guideVerdict','Analyzing strategy');progress('Checking saved history…')
    const sample=await prepare(configs[0],signal,progress,kind==='changes'?prior.meta:null)
    signal.throwIfAborted()
    const {meta,rows,holdout}=sample
    const key=id(plans[0].name)
    const versions=[]
    for(const p of plans)versions.push(await api.version(p))
    const attempts=await log('attempts','getAll')
    const candidates=plans.map(p=>grid(p,standard))
    const trials=attempts.filter(x=>x.meta.hash===meta.hash).reduce((n,x)=>n+x.candidates.flat().length,0)+candidates.flat().length
    const exposed=(await api.store('exposure','getAll')).some(x=>(x.venue===meta.venue||meta.symbol==='Synthetic')&&x.symbol===meta.symbol&&x.to>=holdout&&x.from<end(meta.to,meta.minutes))
    const entry={id:key,versions,meta,plans,configs,candidates,kind,reasons,trials,exposed,app:'1.0.1'}
    await log('attempts','add',entry)
    signal.throwIfAborted()
    const {results}=await execute({rows,total:meta.count,plans},signal,progress)
    signal.throwIfAborted()
    entry.results=results
    await log('reports','add',entry)
    await menu('guideHistory','reports');await api.lists()
    if(signal.aborted)return
    prepared=sample;report(entry);showBars(sample)
  }catch(e){
    if(!signal.aborted){say('guideVerdict','Not evaluated');say('researchNote',e.message)}
  }finally{if(task===controlled){task=null;showBusy(false)}}
}
el('guideAnalyze').onclick=safe(()=>analyze(path==='discover'?'discovery':'own'))
el('demoNow').onclick=()=>analyze('demo')
el('testChanges').onclick=()=>analyze('changes')
async function reopen(key){
  const token=++revision
  const entry=await log('reports','get',key)
  if(!entry||token!==revision||task)return
  report(entry)
  prepared=null;showBars(null)
  try{
    const cached=await prepare(entry.configs[0],new AbortController().signal,()=>{},entry.meta)
    if(latest===entry&&!task){prepared=cached;showBars(cached)}
  }catch{if(latest===entry)say('homeData','Saved report · matching history unavailable')}
}
el('guideHistory').onchange=()=>{if(val('guideHistory'))reopen(val('guideHistory'))}
menu('savedGuides','versions').catch(e=>say('guideFeedback',e.message))
menu('guideHistory','reports').then(keys=>{if(keys.length)return reopen(keys[0])}).catch(e=>say('researchNote',e.message))
showBusy(false)

const challengeFields=[...el('challengePanel').querySelectorAll('input,select')].map(x=>x.id)
restore(get('challenge'),challengeFields)
el('challengePanel').oninput=()=>{
  say('challengeSummary','')
  save('challenge',capture(challengeFields))
  if(task?.prop)cancel()
  el('survival').replaceChildren()
  say('homeProp','Challenge not evaluated');say('propMessage','')
}
function currentProfile(){
  if(el('useLimits')?.checked){
    const preset=scenario(firmSaved().current)
    if(!preset)throw Error('Save a supported evaluation version first.')
    return preset
  }
  const c={...profile,referenceFirm:firmSaved().current||null,capital:num('pcapital'),target:num('pgoal'),second:num('psecond'),daily:num('pday'),total:num('ptotal'),
    model:val('pmodel'),lock:val('plock')==='Yes',days:num('pdays'),consistency:num('pconsistent'),max:num('pqty'),
    zone:val('pzone'),reset:val('presetTime'),open:val('popen'),close:val('pclose'),fee:num('pfee'),payout:num('pgross'),split:num('psplit')}
  checkProfile(c)
  return c
}
el('checkChallenge').onclick=()=>{
  try{
    const c=currentProfile(),amount=n=>(c.capital*n/100).toFixed(2)
    say('challengeSummary',(c.named?'Partial account screen · Target $':'Generic example · Target $')+amount(c.target)+' · Daily loss $'+(c.named&&!c.referenceFirm.daily?'unmodeled':amount(c.daily))+' · Initial total loss allowance $'+amount(c.total)+' · '+c.model+' · Reset '+c.reset+' '+c.zone+' · '+(c.second?'Two phases':'One phase')+'. Verify these assumptions against your rules.')
  }catch(e){say('challengeSummary',e.message)}
}
const shared={el,val,num,say,node,api,config,range,prepare,coverage,execute,currentProfile,log,id,menu,save,get}
const investigate=setupSearch(shared)
const compareReference=setupHealth({...shared,latest:()=>latest,investigate})
setupPaper({...shared,compareReference})
el('simulateChallenge').onclick=async()=>{
  if(task)return
  const control=task=new AbortController()
  control.prop=true
  showBusy(true,true)
  const root=el('survival')
  root.replaceChildren()
  say('propMessage','Checking different starting dates…')
  say('homeProp','Challenge not evaluated')
  try{
    const c=currentProfile()
    let rows,p,total,baseline
    if(val('propSource')==='guide'){
      if(!prepared||!latest)throw Error('Analyze a strategy first or select the synthetic demonstration.')
      rows=prepared.rows;total=prepared.meta.count;p=latest.plans[0]
    }else if(val('propSource')==='original'){
      const m=api.identify()
      if(!m||m.count<300)throw Error('Load at least 300 identified history bars in Advanced.')
      total=m.count;rows=api.bars().slice(0,Math.floor(total*.8))
      const a=num('a'),b=num('b'),kind=val('kind'),warm=Math.floor(rows.length*.5)
      const conf={capital:c.capital,risk:num('risk')/100,slip:num('slip')/100,fee:num('fee')/100}
      if(!Number.isInteger(a)||!Number.isInteger(b)||a<2||a>500||b<2||b>1000||kind==='ema'&&a>=b||kind==='rsi'&&b>=50||
        warm<=Math.max(70,a,kind==='rsi'?0:b)||!(conf.risk>0&&conf.risk<=1)||![conf.fee,conf.slip].every(x=>x>=0&&x<=.1))throw Error('Check baseline settings and warmup length in Advanced.')
      p={...m,name:'Original '+kind+' '+a+'/'+b}
      const ind=indicators(a,b,kind,rows)
      baseline=()=>batch(rows,c,warm,(start,until,observe)=>{
        const {bars}=sim(start,until,ind,conf)
        bars.some((bar,i)=>observe({...bar,next:end(bar.t,m.minutes)},start+i))
      })
    }else if(val('propSource')==='custom'){
      p=api.draft()
      const m=api.identify()
      if(!m||p.symbol!==m.symbol||p.minutes!==m.minutes)throw Error('Load matching history in Advanced first.')
      total=m.count;rows=api.bars().slice(0,Math.floor(total*.8))
    }else{
      p=strategy({...templates.Trend,name:'Trend demo',symbol:'Synthetic',minutes:1440,capital:10000,size:1,stop:2,reward:2})
      const all=syntheticFixture()
      total=all.length;rows=all.slice(0,Math.floor(total*.8))
    }
    if(missing(rows,p.minutes))throw Error('Gaps in challenge data.')
    const runs=baseline?baseline():(await execute({rows,total,plans:[p],profile:c},control.signal,()=>{})).runs
    if(control.signal.aborted)return
    const passed=runs.filter(x=>x.state==='Passed')
    const venue=val('propSource')==='guide'?latest.meta.venue:val('propSource')==='demo'?'Synthetic':api.identify()?.venue
    const summary=(c.named?'Partial limits · '+c.referenceFirm.product+' · ':'')+p.name+' · '+venue+' · '+p.symbol+' · '+label(p.minutes)+' · '+['Passed','Failed','Uncertain','Incomplete'].map(k=>k+' '+runs.filter(x=>x.state===k).length).join(' · ')
    say('homeProp',summary);say('propMessage',summary)
    const ref=c.referenceFirm
    if(c.named)node(root,'p',ref.product+' · Partial rules only. A pass means the modeled targets were reached. Contract quantities, news and payouts require separate verification.')
    else if(ref)node(root,'p',ref.product+' · Generic scenario only. '+(ref.loss&&ref.size===c.capital?runs.filter(r=>r.draw>=100*ref.loss/ref.size).length+' starts reached a drawdown at least as large as the initial loss allowance. This comparison does not model firm-specific trailing rules.':'Account size or allowance unmatched.'))
    node(root,'p','Overlapping starts in the first 80% of history. These counts do not estimate future probabilities. Each phase starts fresh. Loss limits include floating losses. Targets require a flat account.')
    node(root,'p','Drawdown estimates (5th, median, 95th percentiles) '+[.05,.5,.95].map(q=>quantile(runs.map(x=>x.draw),q).toFixed(2)+'%').join(' · ')+'. '+(passed.length?'Median days to pass '+quantile(passed.map(x=>x.elapsed),.5).toFixed(1):'No completed passes.'))
    node(root,'p','Total hypothetical fees '+money(c.fee*runs.length)+'. Conditional payout '+money(c.payout*c.split/100*passed.length)+' if every pass earned the assumed eligible funded profit.')
    const details=node(root,'details','')
    node(details,'summary','Review '+runs.length+' starts and breach reasons')
    for(const r of runs)node(details,'p',date(r.start)+' · phase '+r.phase+' · '+r.state+' · '+r.reason+' · drawdown '+r.draw.toFixed(2)+'%'+(r.elapsed==null?'':' · '+r.elapsed.toFixed(1)+' days'))
  }catch(e){if(!control.signal.aborted)say('propMessage',e.message)}
  finally{if(task===control){task=null;showBusy(false)}}
}
