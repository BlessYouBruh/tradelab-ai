import {contractDesk} from './contract-ui.mjs'
import {priorGridSize} from './lab.mjs'
import {saved} from './firms.mjs'
import {grid,model,intervals,eligible,transfer} from './edge.mjs'
import {label} from './frames.mjs'
import {guidedApi as api} from './studio.mjs'
import {log} from './guide.mjs'
import {createChart,LineSeries} from './charts.mjs'
import {bounds} from './bounds.mjs'
const id=k=>document.getElementById(k)
const f=(x,s='')=>Number.isFinite(x)?x.toFixed(2)+s:'—'
const pct=x=>Number.isFinite(x)?f(100*x,'%'):'—'
const day=t=>new Date(t).toISOString().slice(0,10)
const row=(a,tag='td')=>'<tr>'+a.map(x=>'<'+tag+'>'+x+'</'+tag+'>').join('')+'</tr>'
const metric=(title,value)=>'<div class="score">'+title+'<strong>'+value+'</strong></div>'
export function edgeDesk(){
 id('researchNote').insertAdjacentHTML('afterend','<div class="actions"><button id="openEdge">Edge Analyzer</button><button class="secondary" id="openTimes">Test all available timeframes</button></div>')
 id('guideAnalyze').insertAdjacentHTML('afterend','<button id="draftJoint">Test timeframes × rewards</button><button id="draftTimes" class="secondary">Test all available timeframes</button>')
 id('guideResults').closest('section').insertAdjacentHTML('afterend',`<section class="shared panel" data-page="research" id="edgePanel" hidden>
 <span class="cap">EDGE ANALYZER</span><h2>What would it take to break even?</h2>
 <p id="edgeSource">Run a demo or analyze a strategy to use measured results.</p>
 <select id="edgePlan" aria-label="Comparison strategy" hidden></select><div id="baseEdge"></div>
 <details id="math"><summary>Hypothetical calculator · no price data</summary>
 <div class="fields"><label>Win rate (%)<input id="prob" type="number" value="40"></label><label>Gross reward (R)<input id="pay" type="number" value="2"></label><label>Cost per trade (R)<input id="charge" type="number" value="0.1"></label></div>
 <p id="calc" role="status"></p><div class="scroll" id="surface"></div><p>Cells assume 1R losses and two outcomes. A high win rate can hide large losses. More distant targets may win less often.</p></details>
 <div id="searchEdge" hidden><h3>Compare execution timeframes</h3><p id="estimateEdge"></p>
 <details><summary>Intervals, costs &amp; search limits</summary><div class="flow" id="choicesEdge"></div>
 <p>Disabled intervals require finer data or compatible boundaries. Seconds require genuine ticks. The original interval always runs first.</p>
 <label><input type="checkbox" id="clockRule"> Preserve clock duration for compatible lookbacks and cooldowns. Skip inexact conversions.</label><div class="fields"><label>Gross targets (R)<input id="targets" value="0.5,1,1.5,2,2.5,3,4,5"></label><label>Trial limit<input type="number" id="capTrials" value="128"></label></div>
 <button id="subset">Compare checked intervals</button><p id="assumptions"></p></details>
 <div class="actions"><button id="times">Test all available timeframes</button><button class="secondary" id="ratios">Find promising risk/reward settings</button><button class="secondary" id="joint">Compare timeframes × targets</button><button id="abortEdge" hidden>Cancel</button></div></div>
 <progress id="edgeProgress" hidden></progress><p id="edgeStatus" role="status"></p>
 <div id="comparison" hidden><p id="evidenceNote"></p><details id="edgeAdvanced"><summary>Advanced · comparison and candidate details</summary><p id="auditEdge"></p><div id="matrix" class="scroll"></div><p>Measured later net return. A dash means unavailable. Repeated comparisons are exploratory.</p>
 <div class="actions"><label>Order by<select id="orderEdge"><option>Training score</option><option>Interval</option><option>Trade count</option></select></label><button class="secondary" id="exportEdge">Export comparison</button></div>
 <div id="tableEdge" class="scroll"></div><div id="detailEdge"></div></details></div>
 <details><summary>How the comparison works</summary><p id="splits"></p>
 <p>Same bar counts by default. A 20-bar average spans 20 weeks on weekly data. Weeks start Thursday UTC on these continuous synthetic or spot series. Only complete bars inside each window can trade. Each window starts flat and uses later fills. Warmup uses earlier bars.</p>
 <p>Training score uses the weaker return over two periods under normal and 1.5× fees and slippage, penalizing drawdown, loss streaks and small samples. Both periods need positive results and 10 trades. Tested neighbors must also qualify. We freeze selection before the later check. Final 20% excluded. First replay selects on two earlier subwindows with at least five trades each under both cost assumptions. Account screens scale observed equity to the reference balance and exclude failed or uncertain training paths. Contract limits require actual futures. Second replay refits on both periods. A fixed bet multiplies by 1.5 per positive five-trade block and 0.5 otherwise. The adjusted bound divides submitted family size by that product, capped at one. It tests conditional block success at most half, not profitable expectancy. Reused windows, unlogged choices or adaptive searches invalidate confirmatory interpretation.</p>
 <p>Break-even holds gross flat frequency and mean costs fixed. Flats pay costs. Net already includes costs. R uses original planned risk. The descriptive range uses two standard errors of five-trade block means with at least five blocks. Dependence and repeated testing can make it optimistic. Related intervals and markets are correlated. Require unseen data and prospective paper tests. Prop outcome unavailable without verified rules.</p></details></section>`)
 function calc(){
  try{
   const [p,r,c]=['prob','pay','charge'].map(k=>id(k).valueAsNumber)
   const a=model(p/100,r,c)
   id('calc').textContent=f(a.ev,'R per trade')+' · Break-even '+pct(a.be)+(a.be>1?' (impossible)':'')+' · Required reward '+f(a.required,'R')+' · Positive expectancy requires exceeding break-even.'
   const rr=[.5,1,1.5,2,3,4,5]
   id('surface').innerHTML='<table>'+row(['Wins',...rr.map(x=>x+'R')],'th')+row(['Break-even',...rr.map(x=>pct(model(0,x,c).be))])+[20,30,40,50,60,70,80].map(y=>'<tr><th>'+y+'%</th>'+rr.map(x=>cell(model(y/100,x,c).ev,'R',x===r&&y===p)).join('')+'</tr>').join('')+'</table>'
  }catch{id('surface').replaceChildren();id('calc').textContent='Check win rate, reward and costs.'}
 }
 function cell(v,s,mark){return '<td class="'+(v>0?'gain':v<0?'loss':'')+(mark?' point':'')+'">'+f(v,s)+'</td>'}
 id('math').oninput=calc;calc()
 let sample,job,worker,report,revision=0,launch=false,chart
 const status=s=>id('edgeStatus').textContent=s
 contractDesk()
 const focus=()=>{showView('research');id('edgePanel').scrollIntoView()}
 id('openEdge').onclick=focus
 id('openTimes').onclick=()=>{focus();if(sample)run('times')}
 id('draftJoint').onclick=()=>{if(!id('guideAnalyze').disabled){launch='all';id('guideAnalyze').click()}}
 id('draftTimes').onclick=()=>{if(!id('guideAnalyze').disabled){launch=true;id('guideAnalyze').click()}}
 function cancel(){
  revision++;worker?.terminate();worker=null;id('abortEdge').hidden=id('edgeProgress').hidden=true
 }
 id('abortEdge').onclick=()=>{cancel();status('Cancelled. The submitted grid remains logged.')}
 function configure(){
  const {entry,meta,rows,holdout}=sample,index=+id('edgePlan').value,p=entry.plans[index]
  id("baseEdge").replaceChildren()
  job={meta,rows,holdout,p,version:entry.versions[index],exposed:entry.exposed}
  id('edgeSource').textContent=p.name+' · '+meta.venue+' / '+meta.symbol+' · '+(meta.symbol==='Synthetic'?'Synthetic exercise only. No market evidence.':'Historical spot research only.')+' Final 20% excluded.'
  id('choicesEdge').replaceChildren()
  for(const m of intervals){
   const box=document.createElement('label'),input=document.createElement('input')
   input.type='checkbox';input.value=m;input.checked=eligible(p.minutes,m);input.disabled=!input.checked||m===p.minutes
   box.append(input,label(m));id('choicesEdge').append(box)
  }
  const count=selected().length
  id('estimateEdge').textContent=day(rows[0].t)+' – '+day(rows.at(-1).t)+' UTC · '+rows.length+' bars · '+count+' compatible intervals · local only · no download · up to '+(count*rows.length).toLocaleString()+' source bars per target before stress reruns.'
  for(const k of ['joint','ratios'])id(k).disabled=p.targetMode!=='Reward / risk'
  id('assumptions').textContent='Base '+label(p.minutes)+' · '+p.stop+' '+p.stopMode+' stop · '+p.targetMode+' '+p.target+' · '+p.fee+'% fee and '+p.slip+'% slippage per side · '+p.size+' '+p.sizing+' sizing · $'+p.capital
  run(launch==='all'?'all':launch?'times':'baseline')
  if(launch)focus()
  launch=false
 }
 function selected(){return [...id('choicesEdge').querySelectorAll(':checked')].map(x=>+x.value)}
 function receive(e){
  sample=e.detail;cancel();status('')
  id('searchEdge').hidden=!sample;id('comparison').hidden=true;id('baseEdge').replaceChildren()
  id('edgePlan').replaceChildren();id('edgePlan').hidden=true
  id('edgeSource').textContent='Load a matching guided report to compare settings.'
  if(!sample)return
  sample.entry.plans.forEach((p,i)=>id('edgePlan').add(new Option(p.name,i)))
  id('edgePlan').hidden=sample.entry.plans.length<2
  configure()
 }
 window.addEventListener('researchbars',receive)
 window.addEventListener('customedge',e=>{launch=true;receive(e)})
 id('edgePlan').onchange=configure
 for(const key of ['times','ratios','joint','subset'])id(key).onclick=()=>run(key)
 function summary(x){
  if(!x)return 'Insufficient history for a complete window.'
  const g=x.gross,n=x.net
  return '<div class="rowGrid">'+metric('Closed trades',x.n)+metric('Gross wins',pct(g.win))+metric('Break-even',pct(x.be))+metric('Margin',f(x.margin==null?null:x.margin*100,' pp'))+metric('Net per trade',f(x.netR,'R'))+metric('Drawdown',f(x.dd,'%'))+'</div><p>Gross win / loss averages $'+f(g.w)+' / $'+f(g.l)+' · Realized '+f(x.rr,'R')+' · Net win / loss averages $'+f(n.w)+' / $'+f(n.l)+' · Losing streak '+x.streak+' · Mean cost $'+f(x.cost)+' · Gross $'+f(g.ev)+' ('+f(x.grossR,'R')+') → net $'+f(n.ev)+' per trade.</p><p>Gross loss / flat '+pct(g.loss)+' / '+pct(g.flat)+' · Net win / loss / flat '+[n.win,n.loss,n.flat].map(pct).join(' / ')+' · Net range in USD '+(x.band?x.band.map(v=>f(v)).join(' to '):'insufficient evidence')+'</p>'
 }
 async function run(mode,variant){
  if(!job||!sample)return
  cancel()
  const token=revision,base=mode==='baseline',inspect=!!variant
  const list=base||inspect||mode==='ratios'?[]:['all','times'].includes(mode)?intervals.filter(m=>eligible(job.p.minutes,m)):selected()
  const ratios=['all','joint','ratios'].includes(mode)?id('targets').value.split(',').map(Number):[]
  const payload={...job,clock:inspect?report.clock:id("clockRule").checked,list,ratios,budget:id('capTrials').valueAsNumber,inspect,variant}
  const {rows,...config}=payload
  delete config.variant
  try{
   const tests=grid(payload.p,list,ratios,payload.budget)
   const previous=await log('attempts','getAll')
   const same=x=>x.meta?.hash===payload.meta.hash||x.meta?.symbol===payload.meta.symbol&&x.meta?.venue===payload.meta.venue&&x.meta.from<=payload.meta.to&&x.meta.to>=payload.meta.from
   const counts={guided:previous.filter(same).reduce((n,x)=>n+(x.candidates?.flat().length||0),0),
    discovery:(await log('searches','getAll')).filter(same).reduce((n,x)=>n+9*x.plans.length,0),
    monitoring:9*(await log('health','getAllKeys')).filter(k=>k.includes(payload.meta.hash)).length,
    advanced:await priorGridSize(payload.meta.hash)}
   config.counts=counts
   payload.prior=config.prior=Object.values(counts).reduce((a,b)=>a+b,0)
   payload.reference=config.reference=inspect?report.reference:saved().current||null
   const record={id:new Date().toISOString()+' Edge '+crypto.randomUUID(),plans:[payload.p],meta:job.meta,candidates:[tests],config,app:'1.0.0'}
   if(!inspect)await log('attempts','add',record)
   if(token!==revision)return
   if(!inspect)id('comparison').hidden=true
   id('abortEdge').hidden=id('edgeProgress').hidden=false
   id('edgeProgress').max=tests.length;id('edgeProgress').value=0
   status('Testing '+tests.length+' settings…')
   worker=new Worker(new URL('./edge-worker.mjs',import.meta.url),{type:'module'})
   worker.onerror=()=>{cancel();status('Comparison interrupted. Retry with fewer settings.')}
   worker.onmessage=async({data})=>{
    if(token!==revision)return
    if(data.trial){id('edgeProgress').value++;status(id('edgeProgress').value+' / '+tests.length+' · '+label(data.trial.minutes)+' · '+(data.trial.skip||'training score '+f(data.trial.score)));return}
    cancel()
    if(data.error){status(data.error);return}
    if(inspect){status('Candidate replay · later window');detail(data.results[0].validation,variant);return}
    report={...config,...data}
    const first=data.results[0].validation
    id('baseEdge').innerHTML='<h3>Original · '+label(job.p.minutes)+' · '+job.p.stop+' '+job.p.stopMode+' stop · '+(job.p.targetMode==='Reward / risk'?'1:'+job.p.target+' ('+job.p.target+'R gross)':job.p.target+' '+job.p.targetMode)+'</h3>'+summary(first)
    id('splits').textContent='UTC boundaries · '+data.dates.map(day).join(' / ')+' · prior holdout exposure '+(job.exposed?'detected':'not recorded')
    if(first)id('baseEdge').insertAdjacentHTML('beforeend','<p>Measured window · '+day(first.from)+' through '+day(first.to-1)+' UTC · '+first.bars+' bars</p>')
    if(base){status('Original strategy · later window only. Exploratory.');return}
    const pick=data.results.find(x=>x.selected)
    const valid=data.results.filter(x=>x.validation)
    id('splits').textContent+=' · '+(report.clock?'Exact clock transfer':'Same bar counts')+' · '+tests.length+' submitted settings. Skips include warmup and budget limits.'
    status((pick?'Training candidate '+label(pick.minutes)+' / '+pick.target+(job.p.targetMode==='Reward / risk'?'R':job.p.targetMode)+' · later return '+f(pick.validation.ret,'%')+'. Seek fresh evidence.':'No candidate meets research criteria. Review costs and sample size.')+' '+valid.length+' tested · '+(tests.length-valid.length)+' skipped or failed · '+f(data.ms,' ms'))
    id('comparison').hidden=false
    id('edgeAdvanced').open=!document.body.classList.contains('simple')
    const v=pick?.validation||first,ev=v?.evidence,ref=config.reference
    const notes=['Exploratory only. Later returns after each training cutoff · '+data.walk.map(x=>x?f(x.net,'%'):'no test').join(' / ')]
    if(ev)notes.push('Later '+(pick?'candidate':'original')+' · net profit factor '+f(ev.factor)+' · largest share of wins '+pct(ev.concentration)+' · '+ev.blocks+' five-trade blocks · adjusted p bound '+(ev.adjusted<.001?'<0.001':ev.adjusted.toFixed(3))+' across '+ev.family+' submitted settings.')
    const explain=[pick?'Training choice · '+label(pick.minutes)+' at '+pick.target+(job.p.targetMode==='Reward / risk'?'R':job.p.targetMode)+'.':'No qualifying combination. Showing the original strategy.']
    if(v){
     explain.push('Gross wins '+pct(v.gross.win)+' · '+(v.be==null?'break-even unavailable':pct(v.be)+' needed to break even')+'. '+(v.net.ev>0?'Positive after modeled costs.':'No positive net expectancy.')+' '+(v.stress>0?'Still positive at higher costs.':'Higher costs did not leave a gain.'))
     const b=v.bootstrap
     explain.push(!b?'Fewer than 30 trades. Too few for the block check.':b.low<=0?'Resampled outcomes include losses or break-even.':'Positive resampled range. More forward evidence needed.')
     if(b)notes.push('200 five-trade block resamples · middle 90% mean USD '+f(b.low)+' to '+f(b.high)+(b.breaches==null?'':' · '+b.breaches+' paths touched the starting loss allowance on closed trades.'))
    }
    if(ref)explain.push(ref.product+' · '+(v?.screen?screenText(v.screen):'No supported account screen.')+' Compliance unverified.')
    explain.push((job.exposed?'Holdout previously viewed. ':'')+'Exploratory only. Compare with a separate forward paper journal.')
    id('evidenceNote').textContent=explain.join(' ')
    notes.push('Earlier settings · '+Object.entries(counts).map(([k,n])=>k+' '+n).join(' / ')+'. Related tests still count. Block sampling cannot remove all dependence.')
    id('auditEdge').textContent=notes.join(' ')

    chart?.remove();chart=null;id('detailEdge').replaceChildren()
    const rr=[...new Set(data.results.map(x=>x.target))]
    id('matrix').innerHTML='<table><caption>Later window · measured net return</caption>'+row(['Timeframe',...rr.map(r=>r+(job.p.targetMode==='Reward / risk'?'R':job.p.targetMode))],'th')+[...new Set(data.results.map(x=>x.minutes))].map(m=>'<tr><th>'+label(m)+'</th>'+rr.map(r=>cell(data.results.find(x=>x.minutes===m&&x.target===r)?.validation?.ret,'%')).join('')+'</tr>').join('')+'</table>'
    table()
    try{await log('attempts','add',{...record,id:record.id+' outcome',candidates:[],report})}catch{status('Results could not be archived. Export a copy.')}
   }
   worker.postMessage(payload)
  }catch(e){cancel();status(e.message)}
 }
 function screenText(s){
  return s.state==='Passed'?'Modeled targets reached.':s.state+' · '+s.reason+'.'
 }
 function table(){
  const results=[...report.results].sort((a,b)=>[ (b.score??-Infinity)-(a.score??-Infinity),a.minutes-b.minutes,(b.validation?.n||0)-(a.validation?.n||0)][id('orderEdge').selectedIndex])
  const box=id('tableEdge')
  box.innerHTML='<table>'+row(['Interval','Plan','Score','Trades','Gross wins','Realized','Break-even','Net / trade','Max DD','Stress return','Neighbors','Hours held','Account scenario','Review'],'th')+'</table>'
  for(const x of results){
   const a=x.validation,tr=box.firstChild.insertRow()
   for(const value of [label(x.minutes),x.target+(job.p.targetMode==='Reward / risk'?'R':job.p.targetMode),f(x.score),...(a?[a.n,pct(a.gross.win),f(a.rr,'R'),pct(a.be),f(a.net.ev,' USD'),f(a.dd,'%'),f(a.stress,'%'),x.stable?(report.ratios.length?'Stable screen':'Not tested') :'Fragile',f(a.hours),a.screen?screenText(a.screen):'Off']:[x.skip])])tr.insertCell().textContent=value
   if(a){
    const b=document.createElement('button');b.textContent='Inspect';b.className='secondary'
    b.onclick=()=>run('inspect',{minutes:x.minutes,target:x.target})
    tr.insertCell().append(b)
   }
  }
 }
 id('orderEdge').onchange=table
 id('exportEdge').onclick=()=>{
  const link=document.createElement('a');link.download='TradeLab-comparison.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 function detail(x,p){
  if(!x)return
  chart?.remove()
  const box=id('detailEdge')
  box.innerHTML='<h3>'+label(p.minutes)+' · '+p.target+(job.p.targetMode==='Reward / risk'?'R':job.p.targetMode)+'</h3>'+summary(x)+'<p>'+day(x.from)+' to '+day(x.to)+' UTC · '+x.bars+' bars · '+f(x.n*86400000/(x.to-x.from),' trades/day')+' · Mean hold '+f(x.hours,' hours')+' · Unlevered price change '+f(x.benchmark,'%')+'</p><select id="trace" aria-label="Chart"><option>Close</option><option>Equity</option><option>Drawdown</option></select><div class="chartBox"></div><button id="sendPine" class="secondary">Review this setting in TradingView</button> <button id="keepEdge">Save as a new strategy version</button><details><summary>Closed trades and groups</summary><div class="scroll"><table>'+row(['Exit UTC','Side','Net USD'],'th')+x.detail.trades.map(t=>row([day(t.exit),t.side,f(t.pnl)])).join('')+'</table></div><p></p></details>'
  box.querySelector('details p').textContent=Object.entries({...x.detail.groups.Year,...x.detail.groups.Month,...x.detail.groups.Session,...x.detail.groups.Regime}).map(([k,v])=>k+' · '+v.n+' trades · $'+f(v.pnl)).join(' / ')
  const host=box.querySelector('.chartBox')
  chart=createChart(host,{autoSize:true,grid:{vertLines:{color:'#25252a'},horzLines:{color:'#25252a'}},layout:{background:{color:'#151518'},textColor:'#b9bbc3'}})
  const line=chart.addSeries(LineSeries,{color:'#83dce5'})
  bounds(chart,host)(x.bars)
  id('trace').onchange=()=>{line.setData(x.detail.bars.map((b,i)=>({time:b.t/1000,value:[b.c,x.detail.curve[i],x.detail.draw[i]][id('trace').selectedIndex]})));chart.timeScale().fitContent()}
  id('trace').onchange()
  id('sendPine').onclick=()=>window.dispatchEvent(new CustomEvent('pinevariant',{detail:transfer(job.p,p,report.clock)}))
  id('keepEdge').onclick=async()=>{try{await api.version({...transfer(job.p,p,report.clock),name:job.p.name+' · '+label(p.minutes)+' '+p.target+(job.p.targetMode==='Reward / risk'?'R':job.p.targetMode)});await api.lists();status('New version saved in Advanced. Original preserved.')}catch(e){status(e.message)}}
  box.scrollIntoView()
 }
}
