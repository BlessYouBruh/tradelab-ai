import {stamp} from './clock.mjs'
import {candidates,settings,compatible} from './discovery.mjs'
import {priorGridSize} from './lab.mjs'
import {strategy,templates} from './guided.mjs'
import {familyLimit} from './quant.mjs'
import {end} from './frames.mjs'

const panel=`<section data-page="research" class="panel shared" id="findPanel" hidden>
<span class="eyebrow">STRATEGY SEARCH</span><h2>Which ideas deserve another test?</h2>
<p>Compare fixed rule families or change one part of a draft at a time. All results are exploratory.</p>
<div class="fields">
<label>Market<select id="findMarket"></select></label><label>Candle length<select id="findFrame"></select></label>
<label>Focus<select id="objective"><option>Consistency</option><option>Lower drawdown</option><option>After costs</option></select></label>
<label>Direction for discovery<select id="direction"><option>Long</option><option>Short</option><option>Both</option></select></label>
</div><p id="findHint"></p>
<details><summary>Dates, risk and account limits</summary>
<div class="fields"><label>First day (UTC)<input type="date" id="findFrom"></label><label>Last day (UTC)<input type="date" id="findTo"></label>
<label>Discovery risk per trade (%)<input type="number" id="findRisk" value="1" step=".1"></label>
<label>Reject declines above (%)<input type="number" id="findLoss" value="10"></label>
<label>Challenge rules<select id="findProp"><option>Off</option><option>Use current Prop Firm settings</option></select></label></div>
<p>Leave dates empty for the default range. Use at least 300 closed bars. Improvement keeps the draft's direction, sizing and fees. Discovery uses a $10,000 example with 0.10% fees and 0.05% slippage per side. Limits are illustrative.</p></details>
<details class="searchAdvanced"><summary>Search budget and ranking rules</summary><div class="fields">
<label>Candidate limit (2–16)<input type="number" id="findLimit" value="12"></label>
<label>Estimated bar evaluations (millions, 1–30)<input type="number" id="findBudget" value="12"></label>
<label>Scenario seed<input type="number" id="findSeed" value="42"></label></div>
<p>Reject breaches, excessive declines or nonpositive average gains with enough trades. Require 30 forward trades, 10 validation trades and 3 windows. Flag weak stress returns, three wins contributing over half the gains, at most half positive fixed windows or five weak grid cells. Sort within each group by winning windows, forward decline or stressed return. Challenge passes never earn points.</p></details>
<div class="actions"><button id="discoverNow">Discover potential strategies</button><button class="secondary" id="improveNow">Improve my strategy</button></div>
<p id="draftLabel"></p>
<div id="searchBusy" hidden><progress id="findProgress" max="1"></progress> <button class="secondary" id="cancelSearch">Cancel search</button></div>
<p role="status" id="findMessage"></p><label>Saved searches and attempts<select id="findHistory"></select></label>
<div id="findReport"></div></section>`
const fmt=x=>Number.isFinite(x)?x.toFixed(2):'unavailable'
export function setupSearch({el,val,num,say,node,api,config,range,prepare,coverage,execute,currentProfile,log,id,menu,save,get}){
  el('challengePanel').insertAdjacentHTML('beforebegin',panel)
  const root=el('findReport')
  for(const [a,b] of [['findMarket','guideSource'],['findFrame','guideFrame']]){
    for(const opt of el(b).options)el(a).add(opt.cloneNode(true))
  }
  const simple=()=>val('mode')==='simple'
  const ids=[...el('findPanel').querySelectorAll('input,select')].map(x=>x.id).filter(k=>k!=='findHistory')
  for(const key of ids)if(get('search')?.[key]!=null)el(key).value=get('search')[key]
  function source(){
    const [venue,symbol='Synthetic']=val('findMarket').split(' ')
    return {venue,symbol,minutes:num('findFrame')}
  }
  function hint(){
    const demo=val('findMarket')==='Synthetic'
    if(demo)el('findFrame').value='1440'
    el('findFrame').disabled=demo
    if(!demo)el('direction').value='Long'
    el('direction').disabled=!demo
    const g=source()
    say('findHint',demo?'Synthetic daily prices · 2021–2025. Shorts use hypothetical margin. No market evidence.':g.venue+' spot · long only. Missing history needs your permission. No exchange substitution.')
    say('draftLabel',simple()?'Improve uses your current My Strategy rules on the matching market and interval.':'Improve uses the matching Advanced draft. Choose its venue explicitly above.')
    save('search',Object.fromEntries(ids.map(k=>[k,val(k)])))
  }
  for(const k of ids)el(k).addEventListener('change',()=>{
    hint()
    if(root.childElementCount)status('Settings changed. The report below still uses the saved settings.')
  })
  el('mode').addEventListener('change',hint)
  hint()
  function open(){
    showView('research')
    el('findPanel').scrollIntoView({block:'start'})
  }
  el('discoverGuide').onclick=open
  el('improveOpen').onclick=()=>{
    el('findMarket').value=val('guideSource');el('findFrame').value=val('guideFrame')
    el('findFrom').value=el('findTo').value=''
    hint();open()
  }
  let active
  const status=t=>say('findMessage',t)
  function render(entry,out){
    root.replaceChildren()
    const {meta,plans,options:o,trials}=entry
    node(root,'h3',coverage(meta))
    node(root,'p',(o.improve?'Draft comparison':'Family search')+' · '+o.objective+' · '+plans.length+' planned · '+trials+' grid settings logged through this attempt for these prices. Final 20% excluded.'+(o.repeated?' Earlier searches or exposed dates overlap.':'')+(o.synthetic?' Synthetic exercise only.':''))
    const audit=node(root,'details','')
    node(audit,'summary','Frozen rules, assumptions and search limits')
    node(audit,'pre',JSON.stringify(entry,null,2))
    if(!out?.results){status(out?.error||'No completed report. This search was interrupted or is still running.');return}
    const tested=out.results.filter(x=>!x.error),baseline=tested.find(x=>x.index===0)
    status(tested.length+' of '+plans.length+' evaluated in '+(out.ms/1000).toFixed(2)+' s · '+out.spent.toLocaleString()+' estimated bar evaluations.'+(out.reused?' Reused identical results from '+stamp(Date.parse(out.reused.slice(0,24)))+'.':''))
    const watch=tested.filter(x=>x.tier<=1)
    node(root,'p',(watch.length?'Investigate '+watch.map(x=>x.title).join(', ')+'.':'No candidate cleared the evidence and risk checks.')+' These comparisons reuse dates. Freeze one rule and collect unseen prices before independent testing. No trade signal.')
    if(o.improve&&baseline)node(root,'p','Original · '+baseline.state+' · '+(baseline.reasons.join('. ')||'Review on fresh dates')+'. The draft is unchanged.')
    for(const result of out.results){
      const {title,index,state,stats:s,validation:v,ci,runs}=result
      const card=node(root,'div','');card.className='alternative'
      node(card,'strong',title+' · '+(state||'Not evaluated'))
      if(result.error){node(card,'p',result.error);continue}
      node(card,'p',result.reasons.join('. ')||'Cleared exploratory checks. Separate validation required.')
      if(result.tier===3)node(card,'p','Try a longer continuous sample before changing any parameters.')
      else if(result.shock<=0)node(card,'p','Check whether waiting longer between trades reduces costs. Stress also includes delays, gaps and missed fills.')
      else if(result.unstable>=5)node(card,'p','Compare nearby stops and targets on new dates before choosing a setting.')
      node(card,'p','Validation '+fmt(v.ret)+'% across '+v.trades+' trades · average $'+fmt(v.exp)+' after costs · stressed '+fmt(result.shock)+'%.'+(o.improve&&baseline&&index?' Change from original '+fmt(v.ret-baseline.validation.ret)+' percentage points.':''))
      node(card,'p',result.wins+' of '+result.windows+' positive fixed windows · '+s.n+' forward trades with training selections · peak decline '+fmt(s.dd)+'%.')
      if(runs.length)node(card,'p','Generic challenge · '+['Passed','Failed','Incomplete','Uncertain'].map(k=>k+' '+runs.filter(x=>x.state===k).length).join(' · ')+'. Overlapping starts, no probability estimate.')
      const more=node(card,'details','')
      node(more,'summary','Evidence and exact rules')
      node(more,'p','Development '+fmt(result.devStats.ret)+'% · long buy-and-hold reference '+fmt(result.benchmark)+'% · '+result.unstable+' of 9 settings weak · top three wins '+fmt(s.top)+'% of gains. Forward mean $'+fmt(s.expectancy)+'. '+(ci?'Descriptive 95% block interval $'+fmt(ci[0])+' to $'+fmt(ci[1])+'. ':'Too few trades for a mean interval. ')+(result.failures==null?'Too few trades for scenarios.':result.failures+' of 1,000 resampled paths breached a 10% loss or decline.'))
      node(more,'pre',JSON.stringify({strategy:plans[index].p,runs},null,2))
      const button=node(card,'button','Save as a new version')
      button.className='secondary'
      button.onclick=async()=>{
        if(!confirm('Save '+title+' as a separate Advanced version? Your draft stays unchanged.'))return
        try{await api.version(plans[index].p);await api.lists();button.disabled=true;button.textContent='Saved · open Saved versions & JSON in Advanced'}catch(e){status(e.message)}
      }
    }
    const details=node(root,'details','')
    node(details,'summary','Patterns in earlier prices')
    node(details,'p','Average next candle change from open to close before costs. Groups overlap and do not establish cause. A 5% budget divided across logged grid settings gives '+(100*familyLimit(trials)).toPrecision(3)+'% per comparison. No significance test or independent evidence.')
    for(const x of out.observations)node(details,'p',x.key+' · '+x.n+' observations · '+fmt(x.mean)+'%')
  }
  function busy(flag){
    for(const k of [...ids,'discoverNow','improveNow','findHistory'])el(k).disabled=flag
    el('searchBusy').hidden=!flag
    if(!flag)hint()
  }
  async function run(improve,frozen){
    if(active)return
    const controller=active=new AbortController(),signal=controller.signal
    let entry
    const progress=(message,v=0)=>{if(!signal.aborted){status(message);el('findProgress').value=v}}
    root.replaceChildren();busy(true)
    try{
      const g=frozen?.meta||source(),synthetic=g.symbol==='Synthetic',direction=val('direction')
      const base=frozen?.p||(improve?(simple()?strategy(config()):api.draft()):strategy({...templates.Trend,...g,name:'Discovery',capital:10000,stop:2,reward:2,size:num('findRisk')}))
      if((!frozen&&improve&&simple()&&config().venue!==g.venue)||base.symbol!==g.symbol||base.minutes!==g.minutes)throw Error('Match the draft market and candle length before comparing.')
      if(!improve&&!(base.size>0&&base.size<=100))throw Error('Choose a positive risk percentage up to 100.')
      if(!improve&&direction!=='Long'&&synthetic)base.market='Margin'
      const options={improve,synthetic,direction:improve?(base.rules['Short entry']?(base.rules['Long entry']?'Both':'Short'):'Long'):direction,objective:val('objective'),maxDD:num('findLoss'),
        limit:num('findLimit'),budget:num('findBudget'),seed:num('findSeed'),profile:el('findProp').selectedIndex?currentProfile():null}
      const plans=candidates(base,options)
      const step=g.minutes*60000
      const [a,b]=synthetic?[Date.UTC(2021,0,1),Date.UTC(2025,11,31)]:range(g)
      const first=frozen?g.from:val('findFrom')?Date.parse(val('findFrom')):a
      const last=frozen?g.to:val('findTo')?Math.min(b,Date.parse(val('findTo'))+86400000-step):b
      const count=1+(last-first)/step
      if(!Number.isInteger(count)||count<300||count>11000||synthetic&&first<a)throw Error('Choose 300–11,000 closed candles inside the available dates.')
      settings(Math.floor(count*.8),options)
      progress('Checking saved prices…')
      const {meta,rows,holdout}=frozen?await frozen.load(signal):await prepare({...g,periodRange:[first,last]},signal,progress)
      const searches=await log('searches','getAll'),attempts=await log('attempts','getAll')
      const prior=searches.filter(x=>x.meta.hash===meta.hash)
      const guided=attempts.filter(x=>x.meta.hash===meta.hash)
      const advanced=await priorGridSize(meta.hash)
      const healthTrials=(await log('health','getAllKeys')).filter(key=>key.includes(meta.hash)).length*9
      const trials=advanced+healthTrials+9*(plans.length+prior.reduce((n,x)=>n+x.plans.length,0))+guided.reduce((n,x)=>n+x.candidates.flat().length,0)
      const exposed=(await api.store('exposure','getAll')).some(x=>(synthetic||x.venue===meta.venue)&&x.symbol===meta.symbol&&x.to>=holdout&&x.from<end(meta.to,meta.minutes))
      options.repeated=!!(frozen||exposed||advanced||[...searches,...attempts].some(({meta:m})=>m.symbol===meta.symbol&&m.venue===meta.venue&&m.from<=meta.to&&m.to>=meta.from))
      if(frozen){options.healthVersion=frozen.version;options.profile=frozen.profile}
      entry={id:id((improve?'Improve ':'Discover ')+g.venue+' '+g.symbol),meta,plans,options,trials,exposed,app:'1.0.0-beta.1'}
      await log('searches','add',entry)
      signal.throwIfAborted()
      let result
      for(const earlier of prior.reverse()){
        if(!compatible(entry,earlier))continue
        const saved=await log('outcomes','get',earlier.id)
        if(saved?.results?.every(x=>!x.error)){
          result={...saved,reused:saved.reused||earlier.id}
          break
        }
      }
      signal.throwIfAborted()
      if(!result)result=await execute({rows,total:meta.count,plans,options},signal,progress)
      signal.throwIfAborted()
      await log('outcomes','add',{...result,id:entry.id})
      render(entry,result)
    }catch(e){
      const error=signal.aborted?'Cancelled. Saved versions are unchanged.':e.message
      status(error)
      if(entry)await log('outcomes','add',{id:entry.id,error}).catch(()=>{})
    }finally{
      active=null;busy(false)
      if(entry)menu('findHistory','searches').then(()=>el('findHistory').value=entry.id).catch(e=>status(e.message))
    }
  }
  el('discoverNow').onclick=()=>run(false)
  el('improveNow').onclick=()=>run(true)
  el('cancelSearch').onclick=()=>active?.abort()
  el('findHistory').onchange=async()=>{
    const key=val('findHistory')
    if(!key)return
    try{
      const entry=await log('searches','get',key),out=await log('outcomes','get',key)
      if(!active&&val('findHistory')===key)render(entry,out)
    }catch(e){status(e.message)}
  }
  menu('findHistory','searches').catch(e=>status(e.message))
  return frozen=>{
    if(active)throw Error('Finish or cancel the active search first.')
    open()
    return run(true,frozen)
  }
}
