import {registry,version} from './patterns.mjs'
import {installReplay} from './replay16.mjs'
import {drift} from './session16.mjs'
import {config} from './guide.mjs'
import {guidedApi} from './studio.mjs'
import {strategy,templates} from './guided.mjs'
import {saved} from './firms.mjs'
import {periods,revisionReasons,singleRevision} from './contract-study.mjs'
import {leaf} from './rules.mjs'

const id=k=>document.getElementById(k),v=k=>id(k).value,show=(k,t)=>id(k).textContent=t
const fmt=x=>Number.isFinite(x)?x.toFixed(2):'—',pct=x=>Number.isFinite(x)?(x*100).toFixed(1)+'%':'—'
const date=t=>new Date(t).toISOString().slice(0,10)
const storage='tradelab.contractStudies.v1'
const list=k=>[...new Set(v(k).split(',').map(x=>Number(x.trim())))]
function definition(){
 const choice=v('family15')
 if(choice==='Builder')return guidedApi.draft()
 if(choice==='My Strategy')return strategy(config())
 const n=Number(v('period15'))
 const p=strategy({...templates[choice]||templates.Trend,name:choice,period:n,minutes:1,symbol:'Synthetic',size:1,capital:50000,stop:0.1,reward:2})
 if(choice==='EMA crossover'||choice==='Momentum'||choice==='Volatility'){
  const base={...leaf(),a:n,b:n}
  const rule=choice==='EMA crossover'?{...base,left:'EMA',a:Math.max(2,Math.floor(n/2)),op:'crosses above'}:choice==='Momentum'?{...base,left:'RSI',right:'Number',value:60}:{...base,right:'Upper band'}
  p.rules={'Long entry':rule,'Long exit':{...rule,op:choice==='EMA crossover'?'crosses below':'<'}}
 }
 return p
}
export function contractDesk(){
 const bridge=location.origin==='https://tradelab.example'?window.chrome?.webview:null
 const section=document.createElement('details')
 section.id='contracts15'
 section.innerHTML=`<summary>Analyze my strategy · FirstRate futures</summary>
 <label><input type="checkbox" id="watch20"> Monitor CFD status changes and scheduled strategy declines while open</label><p id="watchnote20" role="status"></p><details><summary>How to start</summary><p>Try synthetic practice and press Play. Select an interval and enable practice alerts for this replay. On Windows with a private archive, choose your contract and strategy, then compare intervals and reward multiples. Check later results after costs and drawdown before interpreting any match. No live CME access. For TradingView, copy or download a supported script, paste into Pine Editor and test on your authorized chart.</p></details><button id="demo21">Synthetic practice</button><button id="scan20">Scan selected archive</button><p id="access15"></p><details><summary>Which data can I use?</summary><p>FirstRate dated contracts use actual one-minute trades for historical research. Continuous series have no executable roll map. OANDA practice CFDs are chart previews. Bank of Canada rates are daily references. Use the separate demo for generated examples. None substitutes for a contract.</p></details><div id="form15">
 <details><summary>Pattern &amp; Market Intelligence · optional entry condition</summary>
 <label>Require matching direction<select id="condition20"><option value="">Original strategy</option><option value="any">Unopposed direction</option><option value="break">Direct break</option><option value="failed">Failed break</option><option value="retest">Retest follow-through</option></select></label>
 <label>Additional check<select id="context20"><option value="match">Pattern only alongside strategy</option><option value="trend">Trend + VWAP + closed 5m move</option><option value="fade">Fade beyond one standard deviation</option></select></label>
 <small>Requires 14 closed bars on 1/2/3/5/10m. Neutral observations cannot authorize entries. Exit and risk rules still apply. Replay shows 1m events. Forecasts remain disabled.</small></details>
 <div class="fields"><label>Futures market<select id="market15"><option>NQ</option><option>MNQ</option><option>ES</option><option>MES</option></select></label>
 <label>Individual contract<select id="expiry15"></select></label>
 <label>Strategy rules<select id="family15"><option>My Strategy</option><option value="Builder">Advanced builder draft</option><option>Trend</option><option>Breakout</option><option>Mean reversion</option><option>EMA crossover</option><option>Momentum</option><option>Volatility</option><option>Opening range</option></select></label>
 <label id="look15">Template lookback<input type="number" id="period15" value="5" min="2"></label>
 <label style="grid-column:span 1">Timeframes<select id="frames15"><option value="all">All compatible</option><option value="manual">Chosen minutes</option></select></label>
 <label id="mins15" hidden>Minute intervals<input id="times15" value="1,3,5,15"></label>
 <label>Targets in R · separated by commas<input id="rr15" value="1,1.5,2,3"></label>
 <label id="risk15">Override stop values · optional<input id="stops15" placeholder="Use strategy stop"></label>
 <label>Whole contracts<input id="qty15" type="number" min="1" value="1"></label>
 <label>Commission USD / side / contract<input id="fee15" type="number" value="2" min="0" step=".01"></label>
 <label>Slippage ticks / side<input id="ticks15" type="number" value="1" min="0"></label>
 </div>
 <label><input id="firm15" type="checkbox"> Screen against saved Prop Firm profile</label><p id="who15"></p>
 <p id="strategy15"></p><p>Test all available timeframes with All compatible. Complete windows only. Comma-separated stop values and rewards are tested together.</p>
 <label>Execution model<select id="model16"><option value="original">Original · one entry per morning</option><option value="sequence">Sequential · one position at a time</option></select></label>
 <div id="sequence16" hidden><div class="fields">
 <label>First entry · Toronto<input type="time" id="start16" value="09:30"></label><label>Flat by<input type="time" id="end16" value="12:00"></label>
 <label>Maximum entries<input type="number" id="count16" min="1" max="50" value="3"></label>
 <label>Cooldown · minutes<input type="number" min="0" id="cool16" value="3"></label>
 <label>Timed exit · minutes<input type="number" min="0" id="hold16" value="20"></label>
 <label>Trail distance · ticks<input type="number" min="0" id="trail16" value="0"></label>
 <label>Move stop to entry after ticks<input type="number" min="0" id="even16" value="0"></label>
 <label>Contracts to exit at 1R<input type="number" min="0" id="partial16" value="0"></label>
 <label>Daily loss guard · USD<input type="number" min="0" id="daily16" value="500"></label>
 </div><p>Zero disables optional controls. Partial exits require two or more contracts and all targets above 1R. Stop changes apply from the next minute. The loss guard limits new entries, but gaps can exceed it. Sequence settings replace draft frequency and cooldown.</p></div>
 <p>Toronto 09:30–12:00 · indicators restart daily. Next minute open, flat by noon. Fixed contracts and these costs replace sizing, exposure and percentage costs. Optional firm checks are partial. No overlapping positions, streak halt or account-level guarantees.</p>
 <div class="actions"><button id="go15">Analyze my strategy</button><button id="cancel15" class="secondary" disabled>Cancel</button></div>
 <p role="status" id="status15"></p></div>
 <label>Saved on this device<select id="history15"></select></label>
 <div id="findings15" hidden><h3 id="title15"></h3><p role="status" id="legacy101"></p><p id="coverage15"></p><p id="answer15"></p>
 <label>Inspect training setting<select id="variant15"></select></label>
 <button id="redo101" hidden>Recalculate selected setting as a new report</button>
 <p id="stats15"></p><p id="firmResult15"></p><p id="warning15"></p>
 <div class="actions"><button id="replay16">Practice historical replay</button><button id="pine15" class="secondary">Open in TradingView Companion</button></div>
 <details id="pair20" hidden><summary>Test two futures together · historical simulation</summary>
<p>Choose a single-entry setting, pin it, then open a saved study for a different root in the same expiry cycle. Each keeps its own stop, target, quantity and costs. Only identical training mornings are joined.</p>
<button id="pin20">Pin first setting</button><p id="first20"></p>
<div class="feedFlow"><label>Combined daily stop budget ($)<input id="budget20" type="number" min="1" value="500"></label><label>Maximum micro equivalents (10 per mini)<input id="max20" type="number" min="1" value="20"></label></div>
<button id="run20">Run paired study</button><p id="result20" role="status"></p>
<p>Custom limits only. No firm approval. When simultaneous entries exceed a limit both are skipped. A possible breach blocks new entries for that day. Existing stops continue, with gaps charged at the open. The adverse bound combines same-minute extremes without diversification credit. No forced intrabar liquidation or inferred tick order.</p></details>
<details><summary>Pattern scan &amp; comparison · exploratory</summary><p style="white-space:pre-line" id="ablation20"></p></details><p id="drift16"></p><p id="mc17"></p><button id="freeze17">Prepare forward test →</button><details id="direction20"><summary>Direction research · no live probability</summary><p id="diagnostic16"></p><p id="benchmark18"></p><p id="model19"></p><details><summary>Outcome distribution and uncertainty</summary><p>One forecast per morning. Symmetric barriers use the first 30 minutes’ average range rounded up to a tick. Same-minute ties stay ambiguous. Net USD uses next open to horizon close, separate from barrier counts. Five-morning block differences are descriptive, not confidence intervals.</p><p id="spread20" style="white-space:pre-line"></p></details></details>
 <details><summary>Advanced · trade statistics and exclusions</summary><p id="detail15" style="white-space:pre-wrap;overflow-wrap:anywhere"></p><div class="scroll" id="grid15"></div></details></div>`
 id('edgeSource').before(section)
 for(const e of registry)id('condition20').add(new Option(e.family+' · '+e.id+' '+e.aliases,e.id))
 const replay=installReplay(bridge)
 id('demo21').hidden=!bridge
 id('demo21').onclick=()=>replay('DEMO')
 if(!bridge){
  show('scan20','Explore patterns · synthetic practice')
  section.querySelector('summary').textContent='Pattern practice · generated example'
 }
 id('scan20').onclick=()=>bridge&&!v('expiry15')?show('access15','Select an available encrypted contract first.'):replay(v('expiry15'))
 id('replay16').onclick=()=>replay(current,current.rows[+v('variant15')])
 id('model16').onchange=()=>id('sequence16').hidden=v('model16')!=='sequence'
 id('guideAnalyze').insertAdjacentHTML('beforebegin','<button id="direct15">Analyze my strategy on real futures</button> ')
 if(!bridge)show('direct15','Explore synthetic patterns · private futures require Windows')
 id('direct15').onclick=()=>{showView('research');section.open=true;section.scrollIntoView()}
 show('access15',bridge?'Private historical samples · USD per contract · no live prices. Existing archives only. Downloads paused pending permission.':'Use the Windows application for private FirstRate archives. The website cannot open these files. The demo below is separate.')
 id('form15').hidden=!bridge
 let keys=[],job,worker,current,records=[],snapshot=null,unreadable=false
 const state=t=>show('status15',t)
 const update=()=>{
  const f=saved().current
  show('who15',f?[f.firm,f.product,f.stage,f.size,f.option].filter(Boolean).join(' · '):'No active account. Choose an exact profile in Prop Firm to compare limits.')
  const family=v('family15')
  id('look15').hidden=['My Strategy','Builder','Opening range'].includes(family)
  id('risk15').hidden=family==='Opening range'
  try{const p=definition();show('strategy15',family==='Opening range'?'First 30-minute range · long or short · one range stop.':p.name+' · '+p.stop+' '+p.stopMode+' stop · overrides use the same unit. Targets above replace the draft target.')}
  catch(e){show('strategy15',e.message)}
 }
 function contracts(){
  const prev=v('expiry15'),opts=keys.filter(key=>key.slice(0,-3)===v('market15'))
  id('expiry15').replaceChildren(...(opts.length?opts.map(x=>new Option(x,x)):[new Option('No authorized archive','')]))
  if(opts.includes(prev))id('expiry15').value=prev
 }
 id('market15').onchange=contracts
 id('frames15').onchange=()=>id('mins15').hidden=v('frames15')==='all'
 id('family15').onchange=update
 for(const key of ['guideName','buyRule','sellRule','lookback','guideStop','period15'])id(key).addEventListener('input',update)
 id('form15').addEventListener('change',()=>{if(!job){state('Ready to analyze these settings.');id('findings15').hidden=true}})
 section.ontoggle=()=>{if(section.open){update();bridge?.postMessage('study:list:menu')}}
 window.addEventListener('firmchange',update)
 let pinned
 function leg(){
  const {plan,settings,meta,rows}=current
  const {minutes,stop,target}=rows[+v('variant15')]
  return {key:meta.key,digest:meta.digest,plan,settings,row:{minutes,stop,target}}
 }
 const caption=l=>l.key+' · '+l.plan.name+' · '+l.row.minutes+'m / '+l.row.target+'R · stop '+l.row.stop
 for(const name of ['budget20','max20'])id(name).oninput=()=>show('result20','Limits changed. Run again.')
 id('pin20').onclick=()=>{
  pinned=leg();show('first20',caption(pinned));show('result20','Choose a different contract from saved studies above.')
 }
 id('run20').onclick=()=>{
  if(job||!bridge)return
  if(!pinned||pinned.settings.root===current.settings.root)return show('result20','Pin a different market first.')
  const pair=[pinned,leg()]
  job={id:crypto.randomUUID(),pair,days:[],budget:id('budget20').valueAsNumber,maxMicro:id('max20').valueAsNumber}
  for(const k of ['go15','run20','pin20','history15','variant15','replay16','budget20','max20'])id(k).disabled=true
  id('cancel15').disabled=false
  show('result20','Checking both archive revisions…')
  load(pinned.key)
 }
 function finish(message){
  const restore=!!job?.original&&!!current
  if(job?.pair){
   for(const k of ['run20','pin20','history15','variant15','replay16','budget20','max20'])id(k).disabled=false
   show('result20',message)
  }
  worker?.terminate();worker=null;job=null
  id('go15').disabled=false;id('cancel15').disabled=true
  for(const el of id('form15').querySelectorAll('input,select'))el.disabled=false
  if(restore)id('findings15').hidden=false
  state(message)
 }
 id('cancel15').onclick=()=>{if(job)bridge.postMessage('study:cancel:'+job.id);finish('Analysis cancelled. No result saved.') }
 function load(key){
  job.key=key;job.waiting=false;state('Checking '+key+' and separating reserved mornings…')
  bridge.postMessage('study:'+key+':'+job.id)
 }
 id('redo101').onclick=()=>{
  if(job||!bridge)return
  try{
   const idx=+v('variant15')
   const existing=records.findIndex(x=>x.recalculatedFrom?.when===current?.when&&x.recalculatedFrom?.digest===current?.meta?.digest&&x.recalculatedFrom?.index===idx)
   if(existing>=0){id('history15').selectedIndex=existing;render(records[existing]);return state('This setting was already recalculated. Showing saved result.')}
   const spec=singleRevision(current,idx,Number(localStorage.getItem(storage+'.count')||0))
   job={...spec,id:crypto.randomUUID(),days:[]}
   id('findings15').hidden=true
   for(const el of id('form15').querySelectorAll('input,select'))el.disabled=true
   id('go15').disabled=true;id('cancel15').disabled=false
   load(current.meta.key)
  }catch(e){finish(e.message)}
 }
 id('go15').onclick=()=>{
  if(!bridge||job)return
  try{
   id('findings15').hidden=true
   update()
   const plan=definition(),root=v('market15'),orb=v('family15')==='Opening range'
   const profile=id('firm15').checked?saved().current:null
   if(id('firm15').checked&&!profile)throw Error('Choose a saved Prop Firm version first or clear the profile checkbox.')
   const settings={root,orb,pattern:v('condition20')?[version,v('condition20'),v('context20')].join('/'):undefined,size:id('qty15').valueAsNumber,fee:id('fee15').valueAsNumber,ticks:id('ticks15').valueAsNumber,
    frames:v('frames15')==='all'?periods:list('times15'),stops:orb?[1]:v('stops15').trim()?list('stops15'):[plan.stop],
    targets:list('rr15'),profile,prior:Number(localStorage.getItem(storage+'.count')||0)}
   if(v('model16')==='sequence'){
    const offset=k=>id(k+'16').valueAsNumber/60000-570
    settings.sequence={start:offset('start'),end:offset('end')}
    for(const k of ['count','cool','trail','even','partial','hold','daily'])settings.sequence[k]=id(k+'16').valueAsNumber
   }
   if(settings.targets.some(x=>!(x>0&&x<=20))||settings.stops.some(x=>!(x>0))||settings.frames.some(x=>!Number.isInteger(x)||x<=0))throw Error('Check positive stops, targets up to 20R and whole minute intervals.')
   job={plan,settings,id:crypto.randomUUID(),days:[]}
   id('findings15').hidden=true
   for(const el of id('form15').querySelectorAll('input,select'))el.disabled=true
   id('go15').disabled=true;id('cancel15').disabled=false
   if(v('expiry15'))load(v('expiry15'))
   else return finish('No authorized archive on this device. Acquisition paused pending permission. No substitute prices used.')
  }catch(e){finish(e.message)}
 }
 window.addEventListener('sample15',({detail:e})=>{
  if(job?.waiting&&e.root===job.settings.root){
   if(/Unchanged|failed|unavailable/i.test(e.message))return finish('No verified sample received. Check Online data and retry.')
   bridge.postMessage('study:list:'+job.id)
  }else bridge?.postMessage('study:list:menu')
 })
 window.addEventListener('data15',({detail:{id:request,value:x}})=>{
  if(x.kind==='list'){
   keys=x.keys;if(!job||job.waiting)contracts()
   if(job?.waiting&&job.id===request){
    if(!v('expiry15'))return finish('No dated sample available. Check Online data and retry.')
    load(v('expiry15'))
   }
   return
  }
  if(!job||request!==job.id)return
  if(x.kind==='error')return finish('Archive unavailable or insufficient. Refresh the selected root in Online data. No fallback used.')
  if(x.kind==='meta'){if(x.key!==job.key)return finish('Contract mismatch');if(job.original&&x.digest!==job.original.digest)return finish('Original archive revision unavailable. Saved report unchanged.')
   job.meta=x}
  if(x.kind==='page'){
   if(x.offset!==job.days.length)return finish('Incomplete page sequence')
   job.days.push(...x.rows);state('Loaded '+job.days.length+' of '+job.meta.used+' mornings · '+job.key)
  }
  if(x.kind==='done'){
   try{
    if(job.pair){
     const i=job.pair[0].days?1:0,l=job.pair[i]
     if(job.meta?.digest!==l.digest)return finish('Archive revision changed. Run a new study.')
     job.pair[i]={...l,days:job.days,meta:job.meta}
     job.days=[];job.meta=null
     if(!i){job.id=crypto.randomUUID();return load(job.pair[1].key)}
    }
    worker=new Worker(new URL('./contract-worker.mjs',import.meta.url),{type:'module'})
    worker.onerror=()=>finish('Worker interrupted. Retry after reopening.')
    worker.onmessage=({data:d})=>{
     if(d.error)return finish(d.error)
     if(d.combined){
      const q=d.combined
      return finish(job.pair.map(caption).join(' + ')+' · '+q.days+' common mornings · '+q.overlap+' with overlapping exposure · net $'+fmt(q.net)+' · closed drawdown $'+fmt(q.closed)+' · adverse bound $'+fmt(q.bound)+' · peak micro equivalents '+q.units+' · skipped entries '+q.excluded+' · possible daily breaches '+q.breaches+' · historical training only.')
     }
     if(!d.result)return state(d.runs+' combinations tested · '+d.skips+' interval/stop exclusions')
     if(job.original&&!d.result.rows.length)return finish('Selected setting unavailable. Original unchanged. '+d.result.skips.join(' '))
     const r={...d.result,recalculatedFrom:job.original,when:new Date().toISOString(),version:'1.0.1'}
     let message='Completed · historical replay only'
     try{
      if(unreadable||localStorage.getItem(storage)!==snapshot||Number(localStorage.getItem(storage+'.count')||0)!==r.settings.prior)throw Error('conflict')
      localStorage.setItem(storage+'.count',String(r.family))
      const next=[r,...records],encoded=JSON.stringify(next)
      localStorage.setItem(storage,encoded);snapshot=encoded;records=next
     }catch(e){message+=e.message==='conflict'?' · saved history unreadable or changed in another tab. Report not saved. Preserve a backup before reloading.':' · local storage full, report not saved'}
     finish(message);history();render(r)
    }
    worker.postMessage(job)
   }catch(e){finish(e.message)}
  }
 })
 function history(){
  id('history15').replaceChildren(...records.map((r,i)=>new Option((revisionReasons(r).length?'Recalculate · ':'')+r.meta.key+' · '+r.plan.name+' · '+r.when,i)))
  id('history15').parentElement.hidden=!records.length
 }
 id('history15').onchange=()=>render(records[+v('history15')])
 id('history15').onclick=()=>{if(!job&&id('findings15').hidden&&records.length)render(records[+v('history15')])}
 function render(r){
  current=r
  const {meta:m,plan:p,settings:a,rows,best}=r
  id('findings15').hidden=false
  show('title15',m.key+' · '+p.name+' · historical only'+(r.patternStudy?.version===version?'':' · earlier calculations, reanalyze before comparing risk'))
  show('coverage15',(m.previous?'Recovered previous revision · latest missing or damaged. ':'')+'FirstRate · '+m.total.toLocaleString()+' one-minute bars · '+m.gaps+' breaks. '+m.used+' of '+m.mornings+' complete mornings used, '+(m.mornings-m.used)+' reserved. Tested '+[...new Set(rows.map(x=>x.minutes+'m'))].join(', ')+'.')
  const b=rows[best]
  show('answer15',(b?'Exploratory training leader after stress costs and drawdown · '+b.minutes+'m / '+b.target+'R. ':'No eligible leader. ')+(r.qualified?'Further review only.':'No setting qualified for further evaluation.')+(b?' Later check · '+b.late.n+' trades, '+pct(b.late.net)+' net wins, USD '+fmt(b.late.ev)+' per trade.':'')+' Insufficient independent evidence. WAIT.')
  id('variant15').replaceChildren(...rows.map((x,i)=>new Option(x.minutes+'m · '+x.target+'R · '+x.stop+' '+(a.orb?'range':p.stopMode)+' stop',i)))
  id('variant15').selectedIndex=Math.max(0,best)
  const table=document.createElement('table')
  for(const line of [['Min','R','Stop','Training trades','Net USD/trade','Closed DD','Floating DD'],...rows.map(x=>[x.minutes,x.target,x.stop,x.train.n,fmt(x.train.ev),fmt(x.train.dd),fmt(x.train.floating)])]){
   const tr=table.insertRow()
   for(const val of line){
    const cell=document.createElement(tr.rowIndex===0?'th':'td')
    if(!tr.rowIndex)cell.scope='col'
    cell.textContent=val;tr.append(cell)
   }
  }
  id('grid15').replaceChildren(table)
  inspect()
 }
 function inspect(){
  const {rows,meta,settings:a,skips,split,family}=current
  const x=rows[+v('variant15')],m=x?.train,f=a.profile
  const sim=x?.simulation
  show('mc17',sim?'300 hypothetical paths · three-morning training blocks over '+sim.sessions+' sessions. Target screen '+sim.target+' · loss floor '+sim.fail+' · daily stop '+sim.daily+' · unresolved '+sim.open+'. Median sessions to target '+(sim.median??'—')+' · 95th percentile sampled drawdown $'+sim.dd+' · closed loss run '+sim.streak+'. Limited sample. Excludes unsupported rules and size checks. No pass probability.':'Block simulation needs a new EOD evaluation study with 30 training mornings and 20 trades.')
  const reasons=revisionReasons(current),old=reasons.length>0
  show('legacy101',old?'Recalculation required for '+reasons.join(', ')+'. Original values shown. '+(bridge&&meta.digest&&x?'Choose one saved setting below. Recalculation uses the same private archive, saved rules and costs with corrected calculations. The original stays in history.':'Requires Windows and the matching authorized archive. No replacement data will be used.'):current.recalculatedFrom?'Recalculated from '+current.recalculatedFrom.when+' · fixed setting only. Original preserved.':'')
  id('redo101').hidden=!old||!bridge||!meta.digest||!x
  id('freeze17').hidden=old||!m?.n
  id('freeze17').onclick=()=>{showView('prop');window.dispatchEvent(new CustomEvent('prepare17',{detail:[current,+v('variant15')]}))}
  const legacy=old||!!a.pattern&&!a.pattern.startsWith(version+'/')
  id('pair20').hidden=legacy||!bridge||!x||!!a.sequence
  if(!job?.pair)show('result20','')
  id('replay16').hidden=legacy||!x||!bridge
  id('pine15').hidden=!!a.pattern||!x||a.orb||a.sequence!=null||!periods.includes(x.minutes)
  const study=current.patternStudy
  show('ablation20',study?['Entry filter · '+(a.pattern||'none')+' · Independent evidence 0. WAIT.',
  'Fixed comparisons at 10:00 Toronto, independent of your selected rules. Lower Brier is better. Small exposed samples, overlapping horizons. Net USD per morning after modeled costs.',
  ...study.comparisons.map(b=>b.minutes+'m '+b.model+' · n '+b.n+' · Brier '+b.brier.toFixed(4)+' · balanced '+(b.balanced==null?'—':pct(b.balanced))+' · net '+fmt(b.net)+' · calibration bias '+fmt(b.calibration)+' · block Δ vs constant '+(b.blockDelta?.map(fmt).join(' to ')||'—')),
  ...Object.entries(study.byFrame).map(([m,x])=>m+'m · '+x.ready+' eligible bars · '+x.events+' observations · '+x.conflicts+' conflicts'),
  ...registry.map(e=>e.id+' · '+(Object.entries(study.counts[e.id]||{}).map(([k,n])=>k+' '+n).join(', ')||'0'))].join('\n'):'Earlier report. Analyze again for geometry.')
  show('benchmark18',(current.benchmark||[]).map(b=>b.minutes+'m · '+b.n+' exposed mornings · trend Brier '+b.brier.toFixed(3)+' vs constant '+b.baseline.toFixed(3)+' · accuracy '+pct(b.accuracy)+' · balanced '+(b.balanced==null?'—':pct(b.balanced))+' · next-open net $'+b.net.toFixed(2)+' · wide / quiet counts '+b.wide.n+' / '+b.quiet.n).join(' | ')+' Overlapping horizons. No independent confirmation. WAIT.')
  show('spread20',(current.benchmark||[]).filter(b=>b.distribution).map(b=>{
   const d=b.distribution,c=d.counts
   return b.minutes+'m · target first '+c.target+' / stop first '+c.stop+' / ambiguous '+c.ambiguous+' / neither '+c.unresolved+' · net p10 / median / p90 '+[d.p10,d.median,d.p90].map(fmt).join(' / ')+' · double cost mean '+fmt(d.doubleCost)+' · average adverse / favorable '+fmt(b.adverse)+' / '+fmt(b.favorable)+' · precision '+pct(b.precision)+' · recall '+pct(b.recall)+' · forecast minus observed '+pct(b.calibration)+' · Brier change by block '+(b.blockDelta?.map(fmt).join(' to ')||'insufficient')
  }).join('\\n')||'Run a new study for these diagnostics.')
  const model=current.frozenModel
  show('model19',model?'Fixed training snapshot · '+model.version+' · '+model.source+' · '+model.training+' mornings. Independent collection suspended pending authorized live data. No live predictions.':'No frozen model for this report. Live predictions unavailable.')
  const d=current.diagnostic
  show('diagnostic16',d?'One observation per morning. Does the 10:14 close exceed 09:59 after a rising or non-rising five-minute move? Later mornings: '+d.n+'. Brier error (lower is better): '+d.model.toFixed(3)+' vs training base rate '+d.constant.toFixed(3)+' and neutral 0.250. Calibration gaps (model minus observed): '+d.bins.map(b=>pct(b.error)+' on '+b.n).join(' / ')+'. Exposed periods and overlapping markets. Too little independent evidence.':'Run a new analysis for the direction diagnostic.')
  show('drift16',(legacy?'Saved pattern version. Reanalyze before replay or pairing. ':'')+(a.sequence?'Sequential replay · Pine export unavailable for this execution model. ':'Original single-entry model. ')+(x?drift(x.train,x.late):'')+'. Separate from forward paper records.')
  show('warning15','Small, correlated samples. Costs and minute paths are uncertain. Final reserve excluded. '+(a.orb?'Opening-range export unavailable. ':'')+skips.join(' · '))
  show('stats15',m?.n?'Training · '+m.n+' trades · gross wins '+pct(m.gross)+' vs '+pct(m.be)+' required from realized outcomes. Net wins '+pct(m.net)+'. Average USD '+fmt(m.grossEv)+' before costs, '+fmt(m.ev)+' after. Maximum drawdown USD '+fmt(m.dd)+' closed / '+fmt(m.floating)+' including adverse movement. '+(m.grossEv>0&&m.ev<=0?'Costs erased the gain. ':'')+(m.uncertainty?'Resampled average USD '+fmt(m.uncertainty.low)+' to '+fmt(m.uncertainty.high)+'.':'Too few trades for block analysis.'):'No training trades. Try a shorter lookback or different rules.')
  show('firmResult15',f&&m?f.firm+' '+f.product+' '+f.stage+' · allowance USD '+(f.loss??'unknown')+' · size '+(m.over==null?'unknown':m.over?'exceeded':'within limit')+' · '+(m.screen?'limits exceeded or incomplete':'no modeled breach')+' · loss floor '+(m.breach?'possible breach (adverse ordering)':'not flagged')+' · consistency '+(m.consistency===null?'unverified':m.consistency?'flagged':'within screen')+'. Scaling, news, actual floor and holiday rules need confirmation. No compliance verdict.':'No firm assessment.')
  show('detail15',meta.first+' – '+meta.last+' · '+meta.digest+'\n'+split+' training mornings · '+family+' submitted settings including prior local attempts. '+(current.sensitive?'Stop / target sensitivity unresolved or weak.':'Other stop or reward settings also survived the training stress check.')+' Earlier looks and overlapping markets limit inference.'+(m?'\nPlanned fixed outcomes before costs '+pct(m.theory)+' / after costs '+pct(m.fixedCost)+' · realized gross average win/loss USD '+fmt(m.win)+' / '+fmt(m.loss)+' · flats '+pct(m.flat)+' · realized gross payoff '+fmt(m.realized)+' · profit factor '+fmt(m.factor)+' · cost USD '+fmt(m.cost)+' · double cost mean '+fmt(m.stress)+' · losing streak '+m.streak+' · mean minutes '+fmt(m.held)+' · ambiguous bars '+m.ambiguous+' (stop first). Possible high-to-low drawdown bound USD '+fmt(m.adverseBound)+'.\nLater exposed check · '+x.late.n+' trades · net mean USD '+fmt(x.late.ev)+' · adjusted block bound '+fmt(x.late.adjusted):''))
 }
 id('variant15').onchange=inspect
 id('pine15').onclick=()=>{
  const {plan,rows,settings:a,from,through,meta}=current,x=rows[+v('variant15')]
  window.dispatchEvent(new CustomEvent('pinevariant',{detail:{...plan,revision16:meta.key+" "+current.when,minutes:x.minutes,target:x.target,stop:x.stop,perDay:1}}))
  for(const [k,z] of Object.entries({symbol13:a.root,from13:date(from),until13:date(through),fee13:a.fee,slip13:a.ticks,qty13:a.size}))id(k).value=z
  id('mode16').value='strategy'
  id('make13').click()
  id('hint13').textContent+=' Use '+meta.key+'. Pine has different warmup, fills, session resets and noon exits. Compare rules, not identical performance.'
 }
 try{snapshot=localStorage.getItem(storage);records=JSON.parse(snapshot??'[]');history();if(records.length)render(records[0])}catch{unreadable=true;records=[];state('Saved report unreadable. Saving paused to prevent data loss. Preserve your backup.')}
}
