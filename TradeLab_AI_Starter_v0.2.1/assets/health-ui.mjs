import {stamp,dayKey} from './clock.mjs'
import {defaults,validateSettings} from './health.mjs'
import {label,end} from './frames.mjs'
const dashboard=`<section class="panel healthHome"><span class="eyebrow">STRATEGY HEALTH</span>
<h3 id="healthSummary">Not evaluated</h3><p id="healthBrief">Run a demo or analyze a strategy to establish a historical reference.</p>
<p id="marketBrief"></p><button id="healthOpen" class="secondary">Review strategy health</button></section>`
const panel=`<section class="shared panel" id="healthPanel" data-page="research" hidden>
<span class="eyebrow">STRATEGY HEALTH</span><h2 id="healthState">Not evaluated</h2>
<p id="reviewSource">Choose a completed guided report first.</p>
<p>Freeze development results and replay the later validation period. The last 20% stays excluded. This review uses historical results. See Paper trading for forward observations.</p>
<details class="searchAdvanced"><summary>Monitoring settings</summary>
<div class="fields">
<label>Window type<select id="hUnit"><option>Trades</option><option>Days</option></select></label>
<label>Window size<input type="number" id="hWidth" value="40"></label>
<label>Minimum trades per sample<input type="number" id="hMin" value="24"></label>
<label>Trades per block<input type="number" id="hBlock" value="4"></label>
<label>Family error budget (fraction)<input type="number" id="hAlpha" value="0.05" step=".01"></label>
<label>Minimum mean decline ($)<input type="number" id="hDrop" value="0" step=".01"></label>
<label>Planned comparisons<input type="number" id="hTests" value="1"></label></div>
<p>Use separate windows for decisions. A one-sided test compares paired blocks of trades. It assumes independent, equally likely signs under no change. Overlapping rolling estimates are descriptive only. New settings create a separate review.</p>
</details>
<label>Additional account checks<select id="healthProp"><option>Off</option><option>Current generic Prop Firm settings</option></select></label>
<div class="actions"><button id="healthRun">Freeze and review</button><button id="healthCancel" class="secondary" hidden>Cancel review</button></div>
<progress id="healthProgress" max="1" hidden></progress><p id="healthNote" role="status"></p>
<label>Saved health reviews<select id="healthHistory"></select></label>
<div id="healthOutput"></div><div id="healthActions" hidden>
<div class="actions"><button id="healthWhy" class="secondary">Investigate deterioration</button><button id="healthEdit">Test suggested improvements</button></div>
<p id="healthIdeas" hidden></p><details id="healthEvidence"><summary>View supporting evidence</summary><div id="healthStats"></div></details>
<div class="actions"><button id="healthExport" class="secondary">Export review JSON</button><button id="healthDelete" class="secondary">Delete review</button></div></div></section>`
const fmt=x=>Number.isFinite(x)?x.toFixed(2):'—'
const usd=x=>x==null?'unavailable':'$'+fmt(x)
const date=stamp
const actions=['Run a historical review.','Collect more closed trades before drawing conclusions.','Keep the rule frozen and collect fresh observations. Stable does not mean profitable.','Review costs and market changes. Wait for another complete window.','Stop relying on the old results. Investigate the repeated decline.','Keep this strategy suspended pending a separate review.','Keep this version out of use until independently revalidated.']
function table(parent,rows,node){
  const wrap=node(parent,'div','');wrap.className='tablewrap'
  const t=node(wrap,'table','')
  for(const [i,values] of rows.entries()){
    const tr=node(t,'tr','')
    for(const v of values)node(tr,i?'td':'th',String(v))
  }
}
function chart(parent,rows,key,title,node){
  const valid=rows.map(x=>x[key]).filter(Number.isFinite)
  if(!valid.length)return
  const lo=Math.min(...valid,0),hi=Math.max(...valid,0)
  node(parent,'p',title+' · '+fmt(lo)+' to '+fmt(hi)+' · earlier to later trades')
  const canvas=node(parent,'canvas','')
  canvas.width=840;canvas.height=130;canvas.setAttribute('aria-label',title)
  const ctx=canvas.getContext('2d')
  const y=x=>118-106*(x-lo)/(hi-lo||1)
  ctx.fillStyle='#374c66';ctx.fillRect(0,y(0),840,1)
  ctx.strokeStyle='#6bddc3';ctx.lineWidth=2;ctx.beginPath()
  let pen=false
  rows.forEach((r,i)=>{
    if(!Number.isFinite(r[key])){pen=false;return}
    ctx[pen?'lineTo':'moveTo'](5+i*830/Math.max(1,rows.length-1),y(r[key]));pen=true
  })
  ctx.stroke()
}
export function setupHealth({el,val,num,say,node,api,prepare,execute,currentProfile,log,id,latest,investigate}){
  el('homeProp').closest('.summaryGrid').insertAdjacentHTML('afterend',dashboard)
  el('findPanel').insertAdjacentHTML('beforebegin',panel)
  el('testChanges').insertAdjacentHTML('afterend','<button class="secondary" id="reviewLink">Review strategy health</button>')
  const note=x=>say('healthNote',x)
  const simple=()=>val('mode')==='simple'
  let selected,active,revision=0
  const compatibility=document.createElement('p')
  compatibility.id='reviewCompatibility'
  el('liveRegime').after(compatibility)
  const market=()=>{
    const description=el('liveRegime').textContent
    const m=selected?.meta
    const compatible=m&&m.venue==='Kraken'&&m.symbol===val('instrument')&&m.minutes===num('frame')&&selected.p.market==='Spot'
    compatibility.textContent=!m?'':compatible?'Same market and interval as the historical review. No live strategy evaluation.':
      'Separate chart. The selected health review uses '+m.venue+' '+m.symbol+' '+label(m.minutes)+'.'
    say('marketBrief',description+' '+compatibility.textContent)
  }
  market();window.addEventListener('marketcondition',market)
  function source(){
    const name=simple()?latest()?.plans[0]?.name:api.draft().name
    say('reviewSource',name?'New review · '+name+(simple()?' · first rule of the selected guided report':' · Advanced draft on matching loaded history'):'Run a demo or analyze a strategy first.')
  }
  el('healthOpen').onclick=el('reviewLink').onclick=()=>{
    source();showView('research');el('healthPanel').scrollIntoView()
  }
  el('mode').addEventListener('change',source)
  window.addEventListener('guidedchange',source)
  document.addEventListener('click',e=>{if(e.target.closest('[data-view=research]'))source()})
  window.addEventListener('displayzone',()=>{if(selected&&!active)show(selected)})
  function show(entry){
    selected=entry
    market()
    const out=el('healthOutput'),stats=el('healthStats')
    out.replaceChildren();stats.replaceChildren()
    el('healthActions').hidden=!entry
    el('healthIdeas').hidden=true;el('healthEvidence').open=false
    if(!entry){
      say('healthSummary','Not evaluated');say('healthState','Not evaluated')
      say('healthBrief','Select a completed report and freeze a reference.');return
    }
    const {p,meta,config,version,result:r}=entry
    const title=p.name+' · '+meta.venue+' '+meta.symbol+' · '+label(p.minutes)
    const comparison='Average per trade · earlier '+usd(r.baseline.avg)+' ('+r.baseline.n+' trades), recent '+usd(r.current.avg)+' ('+r.current.n+' trades).'
    const change=r.level===1?'Too few trades or no complete review window':r.decision.reason
    say('healthSummary',p.name+' · '+r.status)
    say('healthBrief',comparison+' '+change+'. '+actions[r.level]+' Historical through '+date(r.finish)+'.')
    say('healthState',r.status)
    node(out,'h3',title)
    node(out,'p','Frozen development · '+date(meta.from)+' to '+date(r.start)+'. Historical validation · '+date(r.start)+' to '+date(r.finish)+'. '+(meta.symbol==='Synthetic'?'Synthetic exercise only. ':'Historical snapshot only. ')+(entry.exposed?'Previously revealed dates overlap. ':'')+'Reviewed '+date(entry.at)+'.')
    node(out,'p',comparison+' Window · '+config.width+' '+config.unit.toLowerCase()+', minimum '+config.min+' trades.')
    node(out,'p','At the last included close · '+r.condition.labels.join(' · ')+'.')
    node(out,'p',change+'. '+actions[r.level])
    if(r.decision.test)node(out,'p','Last complete check · '+date(r.decision.to)+' · '+r.decision.recent.n+' trades. '+r.decision.test.worse+' of '+r.decision.test.n+' non-tied blocks performed worse than their paired reference blocks.')
    for(const warning of r.notes)node(out,'p',warning)
    node(out,'p','These differences cannot establish the cause. No live orders or approval.')
    say('healthIdeas',(r.current.fee>r.baseline.fee?'Costs rose. Test waiting longer between trades. ':'Compare a slower trend filter with the original rule. ')+(r.notes.some(x=>x.includes('Nearby'))?'Check whether a closer stop changes the outcome. ':'Investigate skipping unusually large candles. ')+'The comparison uses these same dates. Any revision needs separate validation.')
    node(stats,'p','Reference version · '+version+' · included OHLCV '+meta.hash)
    node(stats,'p','Block length '+config.block+' · minimum mean decline $'+fmt(config.drop)+' · family budget '+fmt(100*config.alpha)+'% divided by '+config.comparisons+' before adjustment for repeated windows. Paired block signs may be dependent. Treat all warnings as exploratory.')
    const metrics=[['avg','Mean $'],['pf','Profit factor'],['ret','Net %'],['win','Win %'],['dd','Closed drawdown %'],['longest','Losing streak'],['ratio','Mean / SD'],['cost','Costs $'],['fee','Cost per trade $'],['frequency','Trades / 30 days'],['top','Top three %']]
    table(stats,[['Metric','Development','Validation','Recent'],...metrics.map(([k,title])=>[title,...[r.baseline,r.validation,r.current].map(x=>fmt(x[k]))])],node)
    node(stats,'p','— means undefined. Declines use closed trades and the same starting balance. No annualization. Paper observations unavailable.')
    node(stats,'h3','Conditions at the signal close')
    node(stats,'p','Validation trades can belong to multiple groups. Stability compares earlier and later halves. Historical differences are exploratory.')
    table(stats,[['Group','Trades','Mean $','Profit factor','Decline %','Cost $','Stability'],...r.groups.map(g=>[g.key,g.n,fmt(g.avg),fmt(g.pf),fmt(g.dd),fmt(g.cost),g.reading])],node)
    node(stats,'h3','Review history')
    node(stats,'p','Only completed non-overlapping windows can trigger warnings. Two consecutive declines with statistical support indicate deterioration. Three suspend the strategy pending review. Repeated analysis of the same history is exploratory.')
    const events=node(stats,'div','');events.className='healthEvents'
    for(const x of r.events.slice(-100).reverse())node(events,'p',date(x.to)+' · '+x.status+' · '+x.recent.n+' trades · '+x.reason+(x.test?' · '+x.test.worse+'/'+x.test.n+' blocks lower, one-sided p '+x.test.p.toPrecision(3)+', limit '+x.test.limit.toPrecision(3):''))
    if(r.events.length>100)node(stats,'p','Latest 100 shown. Export includes all review windows.')
    const advanced=node(stats,'div','');advanced.className='searchAdvanced'
    table(advanced,[['Market mix','Development','Validation'],...r.shift.map(x=>[x.key,fmt(100*x.before)+'%',fmt(100*x.after)+'%'])],node)
    table(advanced,[['Stop input','Target input','Validation net %'],...r.sensitivity.map(x=>[fmt(x.stop),fmt(x.target),fmt(x.ret)])],node)
    chart(advanced,r.rolling,'avg','Rolling average ($)',node)
    chart(advanced,r.rolling,'dd','Rolling closed drawdown (%)',node)
    node(advanced,'p','Rolling plots are descriptive. Mean and drawdown update as trades close. Complete configuration and observations are included in the export.')
  }
  async function history(key){
    const token=++revision,keys=(await log('health','getAllKeys')).reverse()
    const target=key||keys[0]
    const entry=target?await log('health','get',target):null
    if(token!==revision)return
    el('healthHistory').replaceChildren(...keys.map(k=>new Option(k.split(' | ')[0],k)))
    if(target)el('healthHistory').value=target
    show(entry);source()
  }
  const error=e=>note(e.message)
  el('healthHistory').onchange=()=>{note('');history(val('healthHistory')).catch(error)}
  history().catch(error)
  function busy(on){
    for(const k of ['healthRun','healthHistory','healthDelete','healthEdit'])el(k).disabled=on
    el('healthProgress').hidden=el('healthCancel').hidden=!on
  }
  async function load(entry,signal){
    if(entry.guided)return prepare(entry.meta,signal,()=>{},entry.meta)
    const m=api.identify(),old=entry.meta
    if(!m||['venue','symbol','minutes','from','to','count'].some(k=>m[k]!==old[k]))throw Error('Load the same Advanced dataset first.')
    const n=Math.floor(m.count*.8),rows=api.bars().slice(0,n),holdout=api.bars()[n].t
    if(await api.fingerprint(rows)!==old.hash)throw Error('Prices changed. The frozen review remains unchanged.')
    return {meta:old,rows,holdout}
  }
  el('healthRun').onclick=async()=>{
    if(active)return
    const controller=active=new AbortController(),signal=controller.signal
    const progress=(text,v=0)=>{note(text);el('healthProgress').value=v}
    busy(true);progress('Checking research history…')
    try{
      const guided=simple(),report=latest()
      const config=guided?{...defaults}:{unit:val('hUnit'),width:num('hWidth'),min:num('hMin'),block:num('hBlock'),alpha:num('hAlpha'),drop:num('hDrop'),comparisons:num('hTests')}
      validateSettings(config)
      const profile=el('healthProp').selectedIndex?currentProfile():null
      const p=guided?report?.plans[0]:api.draft()
      const meta=guided?structuredClone(report?.meta):api.identify()
      if(!p||!meta||meta.count<300||meta.count>50000||p.symbol!==meta.symbol||p.minutes!==meta.minutes)throw Error('Analyze a strategy or load 300–50,000 matching bars in Advanced.')
      if(!guided)meta.hash=await api.fingerprint(api.bars().slice(0,Math.floor(meta.count*.8)))
      const entry={guided,meta,p,config,profile,app:'1.0.0-beta.1',at:Date.now()}
      const {rows,holdout}=await load(entry,signal)
      const keys=(await log('health','getAllKeys')).filter(k=>k.includes(meta.hash))
      // Allocate a summable share across reviews of the same included candles.
      config.comparisons=Math.max(config.comparisons,(keys.length+1)*(keys.length+2))
      entry.exposed=(await api.store('exposure','getAll')).some(x=>x.symbol===meta.symbol&&(x.venue===meta.venue||meta.symbol==='Synthetic')&&x.to>=holdout&&x.from<end(meta.to,meta.minutes))
      const result=await execute({rows,total:meta.count,plans:[p],profile,health:config},signal,progress)
      signal.throwIfAborted()
      entry.version=guided?report.versions[0]:await api.version(p)
      if(!guided)await api.lists()
      entry.id=id(p.name+' · '+meta.venue+' '+meta.symbol+' '+label(meta.minutes)+' | '+meta.hash)
      entry.result=result
      await log('health','add',entry)
      await history(entry.id)
      note('Saved a separate historical review · '+Math.round(result.ms)+' ms worker time. Earlier references remain unchanged.')
    }catch(e){note(signal.aborted?'Cancelled. Prior reviews are unchanged.':e.message)}
    finally{busy(false);active=null}
  }
  el('healthCancel').onclick=()=>active?.abort()
  el('healthWhy').onclick=()=>{el('healthIdeas').hidden=false;el('healthEvidence').open=true}
  el('healthEdit').onclick=async()=>{
    const entry=selected
    if(!entry||!confirm('Compare changes against this frozen rule on the same validation dates? This is exploratory and will not change the reference.'))return
    try{await investigate({...entry,load:signal=>load(entry,signal)})}catch(e){error(e)}
  }
  el('healthExport').onclick=()=>{
    if(!selected)return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(selected,null,2)],{type:'application/json'}))
    a.download='tradelab-health.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  el('healthDelete').onclick=async()=>{
    if(!selected||!confirm('Delete only this local health review and its windows? Strategy versions and final-test exposure logs remain.'))return
    try{await log('health','delete',selected.id);await history();note('Review deleted.')}catch(e){error(e)}
  }
  return entry=>investigate({...entry,load:signal=>load(entry,signal)})
}
