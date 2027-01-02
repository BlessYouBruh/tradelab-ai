import {pine} from './pine.mjs'
import {config} from './guide.mjs'
import {strategy} from './guided.mjs'
import {guidedApi} from './studio.mjs'
import {routes} from './supply.mjs'
import {saved} from './firms.mjs'
import {label} from './frames.mjs'
const id=k=>document.getElementById(k)
const val=k=>id(k).value
const num=k=>id(k).valueAsNumber
const text=(k,s)=>id(k).textContent=s
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem('tradelab.'+k))??f}catch{return f}}
export function companion(){
 id('accessDesk').insertAdjacentHTML('afterend',`<details id="personal"><summary>Set up my workspace</summary>
 <div class="fields"><label>Platform<select id="platform13"><option>TradingView + Tradovate</option><option>TradingView</option><option>NinjaTrader</option><option>Other</option></select></label>
 <label>Preferred future<select id="root13"><option>NQ</option><option>MNQ</option><option>ES</option><option>MES</option></select></label>
 <label>Preferred source<select id="source13"></select></label></div>
 <p>Account setup is optional. Set your display timezone above (Toronto by default). Use Settings for sound and motion.</p><button id="preferences18" class="secondary">Sound and motion</button><p id="plan13"></p><p id="profile13"></p>
 <div class="feedFlow"><button id="save13">Save preferences</button><button class="secondary" id="firm13">Choose account and stage</button><button class="secondary" id="tv13">TradingView companion</button></div>
 <p id="saved13" role="status"></p></details>`)
 for(const [key,r] of Object.entries(routes))id('source13').add(new Option(r.provider,key))
 id('source13').value='demo'
 const prior=read('setup',{})
 for(const key of ['platform13','root13','source13'])if([...id(key).options].some(o=>o.value===prior[key]))id(key).value=prior[key]
 id('preferences18').onclick=()=>{showView('settings');id('soundSettings').scrollIntoView()}
 const showPlan=()=>{
  const r=routes[val('source13')]
  text('plan13',r.authorization+' · '+r.history+'. '+({massive:'No connection. Individual CME terms need clarification.',databento:'No paid requests or credits. Verify licensing first.',practice:'Windows only. Choose NAS100 or US500 separately under Online data. CFD chart only.',demo:'Generated prices for learning.',canada:'Daily reference rates only. Use Canadian data on the dashboard.'}[val('source13')]))
  const p=saved().current
  text('profile13',p?[p.firm,p.product,p.size,p.stage,p.option].filter(Boolean).join(' · '):'No account selected. Optional.')
 }
 id('source13').onchange=showPlan;showPlan();window.addEventListener('firmchange',showPlan)
 const setRoot=()=>{id('focusMarket').value=val('root13');id('focusMarket').onchange()}
 if(prior.root13===val('root13'))setRoot()
 id('save13').onclick=()=>{
  try{
   localStorage.setItem('tradelab.setup',JSON.stringify(Object.fromEntries(['platform13','root13','source13'].map(k=>[k,val(k)]))))
   setRoot();text('saved13','Preferences saved on this device. Choosing a source does not grant access.')
  }catch{text('saved13','Unable to save locally.')}
 }
 id('firm13').onclick=()=>{showView('prop');id('firmDesk').scrollIntoView()}
 id('guideAnalyze').closest('section').insertAdjacentHTML('afterend',`<section class="panel shared" data-page="strategy" id="pinePanel" hidden>
 <details id="tvBox"><summary>TradingView Companion · backtest or monitor</summary>
 <p>Use your own chart subscription. Only the trading rules leave this page when you copy them. No prices are imported or orders sent.</p>
 <div class="fields">
 <label>Export mode<select id="mode16"><option value="strategy">Backtesting strategy</option><option value="indicator">Live intelligence indicator</option></select></label>
 <label>Rule source<select id="rule13"><option>My Strategy form</option><option>Advanced draft</option></select></label>
 <label>Chart root<select id="symbol13"><option>NQ</option><option>MNQ</option><option>ES</option><option>MES</option></select></label>
 <label>First day · UTC<input id="from13" type="date" value="2021-01-01"></label><label>Last day · UTC<input id="until13" type="date" value="2026-12-31"></label>
 <label>Contracts · 0 uses risk sizing<input type="number" id="qty13" min="0" value="1"></label>
 <label>Commission per side in USD<input type="number" min="0" step="0.01" id="fee13" placeholder="Your actual fee"></label>
 <label>Slippage ticks per side<input type="number" min="0" id="slip13" placeholder="Your assumption"></label></div>
 <p>These futures settings replace form sizing when contracts are fixed, exposure caps, multiplier, lot size and percentage friction. Check margin in TradingView. Dates and sessions filter signal bars. Next-bar fills can cross a boundary. Stops use signal-close distances rounded to ticks. Higher frames use the previous completed candle. Fill order, indicator history and risk halts can differ. Firm limits are excluded.</p>
 <div class="feedFlow"><button id="make13">Generate Pine v6</button><button class="secondary" id="copy13" disabled>Copy Pine Script</button><button class="secondary" id="download13" disabled>Download .pine</button></div>
 <p id="hint13" role="status"></p><textarea readonly hidden rows="8" id="code13" aria-label="Generated Pine Script"></textarea>
 <ol><li>Open a dated CME contract on a standard candlestick chart. Choose the interval shown after generation.</li><li>Open Pine Editor, create a blank script for the chosen mode and replace its contents with the copied code. Save and select Add to chart.</li><li>For the indicator, choose an entitled current chart and inspect the panel. It shows conditions only, without account checks or an open position. Chart delay may apply. Historical dates apply only to backtests. Optional intrabar observations can change. For alerts enable notifications in the indicator and select Once Per Bar Close in TradingView. Keep them on-platform without webhooks or forwarding. For the strategy, in Strategy Tester check dates, costs, session, margin and available history. Use only dates covered by that contract. A continuous chart may include roll adjustments. Keep your final test dates private.</li></ol>
 <details><summary>Compare my own authorized results</summary><p>Optional local notes. Enter only your own permitted summary figures. No account details or raw chart data. Compare matching dates and assumptions.</p>
 <div class="fields"><label>Closed trades<input type="number" id="nt13"></label><label>Win rate (%)<input type="number" id="wr13" step="any"></label><label>Net USD<input type="number" id="pl13" step="any"></label></div>
 <button id="log13" class="secondary">Record for generated settings</button><p id="logStatus13"></p><div id="entries13"></div></details></details></section>`)
 id('symbol13').value=val('root13')
 id('guideAnalyze').insertAdjacentHTML('beforebegin','<button id="open13" class="secondary">Monitor in TradingView</button>')
 const reset=()=>{id('code13').hidden=true;id('code13').value='';id('copy13').disabled=id('download13').disabled=true;text('hint13','')}
 function open(){
  showView('strategy')
  id('tvBox').open=true;id('pinePanel').scrollIntoView()
 }
 id('open13').onclick=()=>{id('mode16').value='indicator';reset();open()}
 id('tv13').onclick=()=>{id('symbol13').value=val('root13');reset();open()}
 let title='',result='',variant
 window.addEventListener('pinevariant',e=>{
  variant=structuredClone(e.detail);id('mode16').value='strategy';reset()
  const list=id('rule13');if(list.options.length===2)list.add(new Option('Inspected Edge setting'))
  list.selectedIndex=2;open();text('hint13','Review '+label(variant.minutes)+' · '+variant.target+' '+variant.targetMode+'. Choose your dated contract, costs and research dates.')
 })
 function generate(){
  const p=id('rule13').selectedIndex===2?variant:id('rule13').selectedIndex?guidedApi.draft():strategy(config())
  const root=val('symbol13')
  const code=pine(p,{root,mode:val('mode16'),version:p.revision16||p.name,from:num('from13'),to:num('until13')+86400000,ticks:num('slip13'),commission:num('fee13'),contracts:num('qty13')})
  return {code,name:val("mode16")+" · "+root+' · '+label(p.minutes)+' · '+val('from13')+' – '+val('until13')+' · '+p.name.slice(0,60)+' · '+p.stop+' '+p.stopMode+' / '+p.target+' '+p.targetMode+' · '+val('qty13')+' qty · USD '+val('fee13')+' + '+val('slip13')+' ticks/side'}
 }
 id('tvBox').querySelector('.fields').oninput=reset
 id('make13').onclick=()=>{
  reset()
  try{
   const {code,name}=generate();title=name;result=code
   id('code13').value=code;id('code13').hidden=false
   id('copy13').disabled=id('download13').disabled=false
   text('hint13','Use a dated contract for '+name+'. Check compilation in Pine Editor.')
  }catch(e){text('hint13',e.message)}
 }
 function fresh(){
  try{if(!id('code13').hidden&&result===generate().code)return true}catch{}
  reset();text('hint13','Generate again for your current settings.');return false
 }
 id('copy13').onclick=async()=>{
  if(!fresh())return
  try{await navigator.clipboard.writeText(result);text('hint13','Copied · '+title)}
  catch{id('code13').select();text('hint13','Use Ctrl+C to copy the selected script.')}
 }
 id('download13').onclick=()=>{
  if(!fresh())return
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([result],{type:'text/plain'}));a.download='TradeLab-'+val('symbol13')+'.pine';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 function notes(){
  const a=read('notes',{rows:[]})
  return Array.isArray(a.rows)?a.rows.filter(x=>typeof x==='string'):[]
 }
 function render(){
  id('entries13').replaceChildren(...notes().slice().reverse().map(x=>{const p=document.createElement('p');p.textContent=x;return p}))
 }
 id('log13').onclick=()=>{
  if(!fresh())return
  const n=num('nt13'),w=num('wr13'),pl=num('pl13')
  if(!Number.isSafeInteger(n)||n<1||!Number.isFinite(w)||w<0||w>100||!Number.isFinite(pl)){text('logStatus13','Check trades, win rate and net amount.');return}
  const rows=notes();rows.push(title+' · '+n+' trades · '+w+'% wins · USD '+pl)
  try{const data=JSON.stringify({rows});if(data.length>=240000)throw Error();localStorage.setItem('tradelab.notes',data);render();text('logStatus13','Saved locally · self-reported only.')}catch{text('logStatus13','Local storage unavailable or full.')}
 }
 render()
}
