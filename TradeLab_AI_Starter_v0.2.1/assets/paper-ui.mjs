import {durationFlag} from './firms.mjs'
import {planned,targetNet} from './edge.mjs'
import {hosted} from './policy.mjs'
import {stamp,dayKey} from './clock.mjs'
import {create,example,start,stop,interrupt,requestExit,decide,tick,demoStep,csv,shouldAlert,switchInterval,gates} from './paper.mjs'
import {loadAccounts,persist} from './paper-store.mjs'
import {paperFeed} from './feed.mjs'
import {label} from './frames.mjs'
import {plot} from './plot.mjs'
import {paperOverlay} from './paper-overlay.mjs'
import {stats} from './health.mjs'

const markup=`<section class="shared panel" data-page="live" id="paperPanel" hidden>
<span class="eyebrow">PAPER TRADING · UNVALIDATED</span><h2>Practice with a virtual account</h2>
<p>Exploratory simulation only. No broker, real orders or investment recommendations. Keep this tab open. Interruptions can leave outcomes unknown.</p>
<details id="paperCreate" open><summary>New virtual account</summary>
<div class="fields"><label>Account name<input id="paperName" value="Practice 1" maxlength="64"></label>
<label>Virtual balance ($)<input id="paperCapital" type="number" value="50000"></label>
<label>Market<select id="paperMarket"><option value="Synthetic">Synthetic MES exercise</option><option>BTC/USD</option><option>ETH/USD</option></select></label>
<label>Frozen strategy<select id="paperRule"></select></label>
<label>Max loss at modeled stop ($)<input id="paperRisk" type="number" value="100"></label>
<label>Max exposure (%)<input id="paperCap" type="number" value="100"></label>
<label>Account guardian<select id="paperGuard"><option>Strategy limits only</option><option>Use current generic Prop Firm rules</option></select></label></div>
<p id="paperPlan"></p><button id="createPaper">Create paper account</button>
<button class="secondary" id="refreshRules">Refresh saved versions</button></details>
<label>Your accounts<select id="accounts"></select></label>
<p id="paperNote" role="status"></p>
<div id="paperBody" hidden>
<div class="paperStatus"><div><span id="paperTitle"></span><h2 id="paperState">WAIT</h2></div><p id="paperWhy"></p></div>
<div id="paperMetrics" class="metrics"></div><p id="paperPosition"></p><p id="paperLimits"></p>
<label><input type="checkbox" id="paperAuto"> Enable automatic simulated entries and rule exits for this run</label>
<div class="actions"><button id="startPaper">Start monitoring</button><button id="nextPaper">Next synthetic event</button><button class="secondary" id="pausePaper">Pause</button><button class="secondary" id="stopPaper">Stop</button><button class="secondary" id="exitPaper">Queue paper exit</button><button class="secondary" id="archivePaper">Archive</button></div>
<p id="paperHelp"></p>
<div id="paperFigure" class="figure" hidden><div class="tools"><select aria-label="Synthetic chart time"><option value="UTC">UTC</option></select><button class="fit secondary">Fit</button><button class="expand secondary">Fullscreen</button></div><output></output><div class="plot"></div><a class="foot" href="https://www.tradingview.com/" rel="noreferrer" target="_blank">TradingView Lightweight Charts™ · Synthetic exercise</a></div>
<details><summary>Decision evidence and validation requirements</summary><p id="paperGates"></p><pre id="paperEvidence"></pre></details>
<details><summary>Execution assumptions and forward health</summary><p id="paperCosts"></p><p id="paperHealth"></p><button class="secondary" id="paperCompare">Investigate frozen strategy</button><pre id="paperHealthStats"></pre></details>
<details><summary>Alerts while this tab is open</summary>
<label><input type="checkbox" id="paperVisual"> Show on-screen alerts</label><label><input type="checkbox" id="paperSound"> Play an alert tone</label>
<p>Signals, fills, protection events, risk, interruptions and health warnings. Repeated alerts are limited. No background delivery.</p></details>
</div>
<details id="paperJournal"><summary>Paper journal and decision history</summary>
<div class="fields"><label>Account<select id="journalAccount"><option>Selected</option><option>All</option></select></label>
<label>Instrument<select id="journalInstrument"><option>All</option><option>SIM-MES</option><option>BTC/USD</option><option>ETH/USD</option></select></label>
<label>Strategy name or version<input id="journalStrategy"></label><label>Direction<select id="journalSide"><option>All</option><option>Long</option><option>Short</option></select></label>
<label>From<input type="date" id="journalFrom"></label><label>Through<input type="date" id="journalTo"></label></div>
<p id="journalCount"></p><div class="actions"><button class="secondary" id="paperJson">Export filtered JSON</button><button class="secondary" id="paperCsv">Export closed trades CSV</button></div>
<div id="journalRows"></div></details></section>`
const money=x=>Number.isFinite(x)?x.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:4}):'—'
const date=stamp
const json=x=>JSON.stringify(x,null,2)
const send=(text,ext)=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type:ext==='csv'?'text/csv':'application/json'}))
  a.download='tradelab-paper.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
export function setupPaper({el,val,num,say,node,api,currentProfile,log,compareReference}){
  el('marketPanel').insertAdjacentHTML('afterend',markup)
  el('demoNow').insertAdjacentHTML('afterend','<button id="paperOpen" class="secondary">Paper trading</button>')
  el('marketPanel').querySelector('h2').insertAdjacentHTML('afterend','<button class="secondary" id="paperJump">Open paper trading</button>')
  const banner=node(document.body,'div','')
  banner.className='paperBanner';banner.hidden=true;banner.setAttribute('role','status')
  const demoChart=plot(el('paperFigure')),overlay=paperOverlay(demoChart)
  let a,accounts=[],profiles=[],references=[],owner=false,broken=false,ctx,timer,paint,checkpoint,clockOffset=0
  const note=text=>say('paperNote',text)
  const guard=fn=>async()=>{try{if(!owner||broken)throw Error('Paper storage unavailable or in use in another tab. Reload after closing other tabs.');note('');await fn()}catch(e){note(e.message)}}
  const memory=new Map()
  function alertEvent(e){
    if(!shouldAlert(memory,e,Date.now()))return
    if(el('paperVisual').checked){
      banner.textContent=date(e.t)+' · Paper · '+e.state+' · '+e.reason;banner.hidden=false
      clearTimeout(timer);timer=setTimeout(()=>banner.hidden=true,5500)
    }
    if(el('paperSound').checked&&ctx?.state==='running'){
      const tone=ctx.createOscillator(),gain=ctx.createGain()
      tone.frequency.value=630;gain.gain.value=.04
      tone.connect(gain).connect(ctx.destination);tone.start();tone.stop(ctx.currentTime+.13)
    }
  }
  el('paperSound').onchange=async()=>{
    if(el('paperSound').checked){ctx??=new AudioContext();await ctx.resume()}
  }
  function filtered(){
    const from=val('journalFrom'),to=val('journalTo')
    const include=(t,side)=>(!from||dayKey(t)>=from)&&(!to||dayKey(t)<=to)&&(val('journalSide')==='All'||val('journalSide')===side)
    return accounts.filter(x=>(val('journalAccount')==='All'||x===a)&&(val('journalInstrument')==='All'||x.instrument===val('journalInstrument'))&&
      (x.p.name+' '+x.version).toLowerCase().includes(val('journalStrategy').toLowerCase())).map(x=>({
        name:x.name,id:x.id,venue:x.venue,instrument:x.instrument,version:x.version,strategy:x.p,profile:x.profile,initial:x.initial,risk:x.risk,exposure:x.exposure,
        trades:x.trades.filter(t=>include(t.exit,t.side)),
        events:x.events.filter(e=>include(e.t,e.trade?.side||e.side||(e.dir===1?'Long':e.dir===-1?'Short':'')))
      }))
  }
  function journal(){
    const rows=el('journalRows');rows.replaceChildren()
    const data=filtered(),events=data.flatMap(x=>x.events.map(e=>({...e,name:x.name}))).sort((a,b)=>b.t-a.t)
    say('journalCount',events.length+' events · '+data.reduce((n,x)=>n+x.trades.length,0)+' closed trades. Latest 150 shown. Display zone for dates. Raw evidence uses UTC milliseconds.')
    for(const e of events.slice(0,150)){
      const details=node(rows,'details','')
      node(details,'summary',date(e.t)+' · '+e.name+' · '+e.instrument+' · '+e.state+' · '+e.reason+(e.trade?' · '+money(e.trade.pnl):''))
      if(e.trade)node(details,'p','Entry '+date(e.trade.entry)+' · Exit '+date(e.trade.exit))
      node(details,'pre',json(e))
    }
  }
  window.addEventListener('displayzone',()=>{journal();if(a)render()})
  el('paperJournal').oninput=journal
  el('paperJournal').ontoggle=()=>{if(el('paperJournal').open)journal()}
  el('paperJson').onclick=()=>send(json(filtered()),'json')
  el('paperCsv').onclick=()=>send(filtered().map((x,i)=>csv(x,x.trades).split('\r\n').slice(i?1:0).join('\r\n')).filter(Boolean).join('\r\n'),'csv')
  function choices(){
    el('accounts').replaceChildren(...accounts.map(x=>new Option(x.name+' · '+x.instrument+(x.mode==='Archived'?' · archived':''),x.id)))
    if(a)el('accounts').value=a.id
  }
  function render(){
    el('paperBody').hidden=!a
    if(!a)return
    paperFeed.selected=a
    const running=a.mode==='Running',x=a.position,last=a.events.at(-1),archive=a.mode==='Archived'
    el('accounts').disabled=running;el('createPaper').disabled=running
    el('paperAuto').disabled=running||archive
    el('startPaper').disabled=running||archive||(hosted&&!a.demo)
    el('nextPaper').hidden=!a.demo;el('nextPaper').disabled=!running||a.step>=4
    el('startPaper').disabled||=a.demo&&a.step>=4
    el('stopPaper').disabled=archive||a.mode==='Stopped'||!!x
    el('pausePaper').disabled=!running
    el('exitPaper').disabled=!running||!x||!!a.order
    el('archivePaper').disabled=archive
    say('paperTitle',a.mode+' · '+a.venue+' '+a.instrument+' · '+a.p.name+' · '+label(a.p.minutes))
    say('paperState',a.status)
    say('paperWhy',(last?date(last.t)+' · ':'')+a.reason+(a.order?' · Order waiting for a later trade.':'')+(a.uncertain?' Unobserved interval. Review required.':''))
    const metrics=el('paperMetrics');metrics.replaceChildren()
    for(const [title,value] of [['Balance',a.balance],['Last equity',a.equity],['Realized',a.trades.reduce((sum,t)=>sum+t.pnl,0)],['Floating',a.equity-a.balance],['Exposure left',Math.max(0,a.equity*a.exposure/100-(x?x.units*(a.lastTick?.price??x.price):0))],['Fees',a.fees]]){
      const box=node(metrics,'div','');box.className='metric';node(box,'span',title);node(box,'strong',money(value))
    }
    const reward=v=>v==null?'unavailable':v.toFixed(2)+'R'
    say('paperPosition',x?x.side+' · '+x.qty+' at '+money(x.price)+' · stop '+money(x.stop)+' · target '+money(x.target)+' · planned loss '+money(x.risk)+' · gross '+reward(planned(x))+' · after modeled costs '+reward(targetNet(x,a.p,a.demo)):'No open position · '+a.trades.length+' closed')
    say('paperLimits','Risk cap '+money(a.risk)+' · exposure '+a.exposure+'% · peak decline '+a.draw.toFixed(2)+'% · '+(a.block||'No permanent block')+(a.profile?(a.profile.named?' · Scenario phase ':' · Generic phase ')+a.phase+' · '+(a.guardian?.reason||'Not evaluated'):''))
    say('paperHelp',a.demo?a.step>=4?'Exercise complete. Stop and create a new account to repeat the four-event scenario.':'Synthetic MES only. Advance one event at a time to see a closed bar, next trade and price moves. No CME data.':
      hosted?'Saved account only. Hosted market connections are disabled. See Data Source Manager.':'Select '+a.instrument+' and '+label(a.p.minutes)+' in Live Market and use Connect & remember. Monitoring waits for a new close. A chart change blocks entries. Stop or pause before switching accounts.')
    say('paperGates','Unvalidated. Only frozen rules are required to start this experiment. No independent certification. Required for future validation · '+gates.join(' · ')+'. No outcome guarantees profitability.')
    say('paperEvidence',json({lastDecision:last,version:a.version,rule:a.p,profile:a.profile,activity:a.daily,guard:a.guardian,latestObservation:a.lastTick}))
    say('paperCosts',(a.demo?'Whole synthetic contracts · $5/point, $1 fee and one quarter-point slippage tick per side. Fixed five-point stop and ten-point target.':
      'Per side · fee '+a.p.fee+'%, slippage '+a.p.slip+'%, half-spread '+a.p.spread/2+'%. Spot only, no financing.')+' One open position. Observed trades are proxies. No bid/ask, depth, queue, margin or guaranteed liquidity. Gaps may exceed planned loss. Paper markers appear only on observed chart bars.')
    const h=a.health,s=stats(a.trades,a.initial)
    if(a.profile?.referenceFirm){
      const ref=a.profile.referenceFirm
      el('paperLimits').textContent+=' · '+ref.product+(a.profile.named?' · Partial limits only. No eligibility verdict.':' reference only. Generic limits apply.')
      if(ref.firm==='Lucid'){
        const flag=durationFlag(a.trades)
        el('paperLimits').textContent+=' Simulated holds ≤5s · '+(flag==null?'insufficient evidence':flag?'over half of profitable P&L':'at most half of profitable P&L')+'. Review exact fill times separately.'
      }
    }
    say('paperHealth',a.demo?'Synthetic results excluded from forward monitoring.':(h?.status||'Not evaluated')+' · '+(a.reference?a.initial===a.reference.p.capital?'Frozen development mean '+money(a.reference.result.baseline.avg)+' · risk caps and observed gaps may affect comparisons.':'Capital differs from reference. Comparison suppressed.':'No matching frozen health reference')+' · journal mean '+money(s.avg)+' · '+s.n+' trades.')
    say('paperHealthStats',json({overall:s,baseline:a.reference?.result.baseline,recent:h?.current,groups:h?.groups,decision:h?.decision}))
    el('paperCompare').hidden=!a.reference
    el('paperFigure').hidden=!a.demo
    if(a.demo){
      const bars=a.demoBars||[]
      demoChart.set(bars);overlay(a,bars,1)
    }
    paperFeed.repaint()
    if(el('paperJournal').open)journal()
  }
  function save(item=a){
    clearTimeout(checkpoint);checkpoint=null
    return persist(item).catch(e=>{
      broken=true
      interrupt(item,Date.now(),'Local storage error')
      note('Simulation halted. Reload before continuing. '+e.message);render()
    })
  }
  function change(fn,fast=false){
    if(!a||broken||!owner)return
    const n=a.events.length
    try{fn()}catch(e){interrupt(a,Date.now(),e.message);note(e.message)}
    const events=a.events.slice(n)
    for(const e of events)alertEvent(e)
    if(events.length||!fast){save();render()}
    else{
      checkpoint??=setTimeout(()=>save(),500)
      paint??=setTimeout(()=>{paint=null;render()},300)
    }
  }
  const live=()=>owner&&!broken&&a&&!a.demo&&a.mode==='Running'
  paperFeed.trade=(x,now)=>{
    clockOffset=now-Date.now()
    if(live()&&a.instrument===x.symbol)change(()=>tick(a,x,now),true)
  }
  paperFeed.bars=data=>{
    if(live()&&data.symbol===a.instrument)change(()=>decide(a,data),true)
  }
  paperFeed.switch=m=>{if(live())change(()=>switchInterval(a,m,Date.now()+clockOffset))}
  paperFeed.offline=reason=>{if(live())change(()=>interrupt(a,Date.now()+clockOffset,reason))}
  function ruleList(){
    const market=val('paperMarket'),demo=market==='Synthetic'
    el('paperRule').replaceChildren(new Option(demo?'Synthetic MES · long':'EMA 20 example · 1m','example'))
    if(demo)el('paperRule').add(new Option('Synthetic MES · short','short'))
    else for(const x of profiles.filter(x=>x.p.symbol===market&&x.p.market==='Spot'&&!x.p.carry)){
      const health=references.some(r=>r.version===x.id&&r.meta.venue==='Kraken')
      el('paperRule').add(new Option(x.p.name+' · '+label(x.p.minutes)+' · '+x.id.slice(0,19)+(health?' · health baseline':''),x.id))
    }
    say('paperPlan',demo?'Illustrative futures arithmetic. Select automatic simulation before starting to see a full fill sequence.':'Kraken spot only. Choose a saved version explicitly. Research on other venues does not transfer validation. Use Research → Freeze and review to add a compatible health reference.')
  }
  async function refresh(){
    profiles=(await api.store('profiles','getAll')).reverse()
    references=(await log('health','getAll')).reverse()
    ruleList()
  }
  el('paperMarket').onchange=ruleList
  el('paperRule').onchange=()=>{
    const record=profiles.find(x=>x.id===val('paperRule'))
    if(!record)return
    const r=references.find(x=>x.version===record.id&&x.meta.venue==='Kraken')
    say('paperPlan','Frozen '+record.p.name+' · '+record.p.market+' · '+label(record.p.minutes)+' · '+(r?'Health baseline · '+r.result.status+' · match virtual balance '+money(record.p.capital)+' for forward comparison.':'No Kraken health baseline. Exploratory observation only.'))
  }
  el('refreshRules').onclick=guard(refresh)
  el('paperOpen').onclick=el('paperJump').onclick=()=>{
    showView('live');el('paperPanel').scrollIntoView()
    if(!a)refresh().catch(e=>note(e.message))
  }
  el('createPaper').onclick=guard(async()=>{
    if(a?.mode==='Running')throw Error('Pause first.')
    const market=val('paperMarket'),key=val('paperRule')
    const saved=profiles.find(x=>x.id===key)
    if(!saved&&!['example','short'].includes(key))throw Error('Refresh and choose a frozen rule.')
    const p=saved?.p||example(market,key==='short')
    const reference=(await log('health','getAll')).reverse().find(x=>x.version===key&&x.meta.venue==='Kraken')
    const name=val('paperName').trim()
    if(accounts.some(x=>x.name===name))throw Error('Use a unique account name.')
    a=create({id:crypto.randomUUID(),name,p,version:saved?.id||'example-v1-'+market+'-'+key,reference,
      balance:num('paperCapital'),risk:num('paperRisk'),exposure:num('paperCap'),profile:el('paperGuard').selectedIndex?currentProfile():null,created:Date.now()})
    accounts.unshift(a);await save()
    el('paperCreate').open=false;el('paperAuto').checked=false
    el('paperName').value='Practice '+(accounts.length+1)
    choices();render()
  })
  el('accounts').onchange=guard(()=>{
    if(a?.mode==='Running')throw Error('Pause first.')
    a=accounts.find(x=>x.id===val('accounts'));el('paperAuto').checked=false;render()
  })
  el('startPaper').onclick=guard(()=>{
    if(!a.demo&&(val('instrument')!==a.instrument||num('frame')!==a.p.minutes||!el('connect').disabled))throw Error('Connect to the matching Kraken market and timeframe first.')
    if(a.uncertain&&!confirm('No fill can be determined during the gap. Resume observation for exits only? The resulting trade is flagged and excluded from health.'))return
    change(()=>start(a,a.demo?Date.now():Date.now()+clockOffset,el('paperAuto').checked,true))
  })
  el('nextPaper').onclick=guard(()=>change(()=>{
    const rows=demoStep(a)
    if(a.step%4===1)a.demoBars=rows
    else if(a.lastTick){
      const t=Math.floor(a.lastTick.t/60000)*60000,price=a.lastTick.price,b=a.demoBars.at(-1)
      if(t===b.t){b.h=Math.max(b.h,price);b.l=Math.min(b.l,price);b.c=price}
      else a.demoBars.push({t,o:price,h:price,l:price,c:price,v:0,partial:true})
    }
  }))
  el('pausePaper').onclick=guard(()=>change(()=>interrupt(a,Date.now(),'Paused by user')))
  el('stopPaper').onclick=guard(()=>change(()=>stop(a,Date.now())))
  el('archivePaper').onclick=guard(()=>{
    if(confirm('Archive this account permanently? Open outcomes remain unresolved. No exit will be invented.')){
      change(()=>stop(a,Date.now(),true));choices()
    }
  })
  el('exitPaper').onclick=guard(()=>change(()=>requestExit(a,a.demo?(a.lastTick?.t??a.started):Date.now()+clockOffset)))
  el('paperCompare').onclick=guard(()=>compareReference(a.reference))
  async function restore(){
    accounts=await loadAccounts()
    if(owner)for(const item of accounts)if(item.mode==='Running'){
      interrupt(item,Date.now(),'Browser session ended');await save(item)
    }
    a=accounts[0];el('paperCreate').open=!a
    el('paperName').value='Practice '+(accounts.length+1)
    choices();render();await refresh()
    if(!owner&&a?.mode==='Running')say('paperWhy','Read-only snapshot from another tab. No active monitoring here.')
    if(!owner)note('Read only. Another tab owns the simulator or browser locks are unavailable.')
  }
  if(navigator.locks)navigator.locks.request('tradelab.paper.writer',{ifAvailable:true},async lock=>{
    owner=!!lock
    await restore()
    if(lock)await new Promise(resolve=>window.addEventListener('pagehide',()=>{
      if(a?.mode==='Running')change(()=>interrupt(a,Date.now(),'Page closed'))
      owner=false;resolve()
    },{once:true}))
  }).catch(e=>note(e.message))
  else restore().catch(e=>note(e.message))
}
