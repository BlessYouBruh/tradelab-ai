"use strict";
const navButtons=[...document.querySelectorAll('[data-view]')];
function showView(name){if(!navButtons.some(b=>b.dataset.view===name))name='overview';$('marketPanel').hidden=!(name==='live'||(name==='overview'&&!document.body.classList.contains('simple')));for(const b of navButtons)b.setAttribute('aria-pressed',String(b.dataset.view===name));for(const el of document.querySelectorAll('[data-page]'))el.hidden=el.dataset.page!==name;if(name==='overview')requestAnimationFrame(()=>draw(lastResearch?.test.curve||[]));}
for(const b of navButtons)b.addEventListener('click',()=>showView(b.dataset.view));for(const b of document.querySelectorAll('[data-go]'))b.addEventListener('click',()=>showView(b.dataset.go));
function summary(){const c=Number($('capital').value);$('sumCapital').textContent=Number.isFinite(c)&&c>0?c.toLocaleString():'—';for(const [out,input] of [['sumTarget','ptarget'],['sumDaily','pdaily'],['sumMax','pmax']])$(out).textContent=$(input).value+'%';}
for(const id of configIds)$(id).addEventListener('input',summary);$('loadConfig').addEventListener('change',()=>setTimeout(summary,100));
const localKey='tradelab.settings.v2';$('saveLocal').onclick=()=>{try{localStorage.setItem(localKey,JSON.stringify({version:2,settings:Object.fromEntries(configIds.map(id=>[id,$(id).value]))}));$('localStatus').textContent='Saved settings on this browser only.';}catch(e){$('localStatus').textContent='Unable to save locally: '+e.message;}};$('clearLocal').onclick=()=>{try{localStorage.removeItem(localKey);$('localStatus').textContent='Saved copy removed. Current form values are unchanged.';}catch(e){$('localStatus').textContent='Unable to remove settings.';}};
try{const saved=JSON.parse(localStorage.getItem(localKey)||'null');if(saved?.version===2&&configIds.every(id=>typeof saved.settings?.[id]==='string')&&['ema','rsi','breakout'].includes(saved.settings.kind)){ $('kind').value=saved.settings.kind;$('kind').onchange();for(const id of configIds)$(id).value=saved.settings[id];$('localStatus').textContent='Restored settings from this browser. Run a new test.';}}catch(e){$('localStatus').textContent='Saved settings could not be restored.';}
summary();showView('overview');
const oldRun=$('run').onclick;$('run').onclick=()=>{oldRun();showView('overview');};window.addEventListener('resize',()=>{if(!$('chart').closest('[data-page]').hidden)draw(lastResearch?.test.curve||[]);});
if(location.hostname!=='tradelab.example' && 'serviceWorker' in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{ /* App remains usable without offline support. */ });
for (const id of configIds.slice(7)) {
  $(id).addEventListener('input',()=>{$('propReport').textContent='WAIT — rules changed. Evaluate the path again.'})
}
$('loadConfig').addEventListener('change',()=>showView('prop'))
