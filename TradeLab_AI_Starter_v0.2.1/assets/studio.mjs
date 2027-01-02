import {setupLab} from './lab.mjs'
import {groups,leaf,metrics} from './rules.mjs'
import {defaults,choices,validate} from './simulator.mjs'
import {frames,label,end} from './frames.mjs'
import {display} from './report.mjs'
const el=id=>document.getElementById(id)
const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text})
const message=text=>el('customStatus').textContent=text
let draft=structuredClone(defaults),source,worker,revision=0
const intervals=[...frames,2,10].filter(m=>m>0).sort((a,b)=>a-b)
const presets={'All day':['UTC','00:00','00:00'],Asian:['Asia/Tokyo','09:00','18:00'],London:['Europe/London','08:00','17:00'],'New York':['America/New_York','08:00','17:00'],Overlap:['Europe/London','08:00','17:00']}
function changed(){
  revision++
  worker?.terminate()
  worker=null
  message('Draft changed · saved simulations keep their original settings.')
}
function input(parent,key,title,options,format=x=>x,type='text'){
  const box=node('label',title)
  const field=node(options?'select':'input')
  field.id='custom-'+key
  if(options)for(const option of options)field.add(new Option(format(option)||'Choose a market',option))
  else{
    field.type=type
    if(type==='number')field.step='any'
  }
  if(type==='checkbox')field.checked=!!draft[key]
  else field.value=draft[key]
  field.oninput=()=>{
    changed()
    draft[key]=type==='checkbox'?field.checked:typeof defaults[key]==='number'?field.value===''?NaN:+field.value:field.value
    if(['market','symbol','multiplier','lot'].includes(key)){
      draft.specified=false
      el('custom-specified').checked=false
    }
    if(key==='session'&&presets[draft.session]){
      ;[draft.zone,draft.start,draft.finish]=presets[draft.session]
      render()
    }
    if(key==='minutes')trees()
  }
  box.append(field)
  el(parent).append(box)
}
function render(){
  for(const id of ['identity','hours','exits','costs','limits','week'])el(id).replaceChildren()
  input('identity','name','Name')
  input('identity','description','Description')
  input('identity','symbol','Instrument',['','BTC/USD','ETH/USD','Synthetic'])
  input('identity','minutes','Primary bars',intervals,label)
  input('hours','session','Session preset',choices.session)
  input('hours','zone','IANA timezone')
  for(const [key,title] of Object.entries({start:'Start',finish:'End',nyStart:'Overlap · NY start',nyEnd:'Overlap · NY end'}))input('hours',key,title,null,undefined,'time')
  for(const day of defaults.days){
    const box=node('label',day),field=node('input')
    field.type='checkbox';field.checked=draft.days.includes(day)
    field.onchange=()=>{changed();draft.days=field.checked?[...draft.days,day]:draft.days.filter(x=>x!==day)}
    box.prepend(field);el('week').append(box)
  }
  const fields={
    exits:{stopMode:'Stop basis',stop:'Stop % or ATR multiple',targetMode:'Target basis',target:'Target multiple or %',atr:'ATR period',trail:'Trail % · 0 off',even:'Move stop to entry at R · 0 off'},
    costs:{market:'Execution model',multiplier:'Units per contract',lot:'Quantity increment',spread:'Full spread %',fee:'Commission % per side',slip:'Slippage % per side',carry:'Annual carry cost %'},
    limits:{capital:'Starting balance USD',sizing:'Size method',size:'Units, USD risk or equity %',exposure:'Max exposure %',positions:'Simultaneous positions',perDay:'Trades per UTC day',daily:'Daily loss %',drawdown:'Account drawdown %',streak:'Loss streak limit',cooldown:'Full cooldown bars'}
  }
  for(const [id,map] of Object.entries(fields))for(const [key,title] of Object.entries(map))input(id,key,title,choices[key],undefined,'number')
  input('costs','specified','I checked these contract specifications',null,undefined,'checkbox')
  trees()
}
function button(parent,title,action){
  const b=node('button',title)
  b.className='secondary'
  b.onclick=()=>{changed();action()}
  parent.append(b)
}
function ruleField(parent,obj,key,options,format=x=>x){
  const control=node(options?'select':'input')
  if(options)for(const opt of options)control.add(new Option(format(opt),opt))
  else control.type='number'
  if(key==='frame'&&!options.includes(obj.frame))control.add(new Option('Incompatible · change',obj.frame))
  control.value=obj[key]
  control.setAttribute('aria-label',({a:'Left period',b:'Right period',frame:'Confirmation timeframe',op:'Comparison'})[key]||key)
  control.oninput=()=>{
    changed()
    obj[key]=typeof obj[key]==='number'?control.value===''?NaN:+control.value:control.value
    if(['left','right'].includes(key))trees()
  }
  parent.append(control)
}
const period=type=>['Average volume','SMA','EMA','ATR','RSI','Previous high','Previous low','Upper band','Lower band'].includes(type)
function group(parent,obj,depth,remove){
  const box=node('div')
  box.className='ruleGroup'
  parent.append(box)
  ruleField(box,obj,'join',['AND','OR'])
  button(box,'+ Condition',()=>{obj.items.push(leaf());trees()})
  if(depth<4)button(box,'+ Group',()=>{obj.items.push({join:'OR',items:[leaf()]});trees()})
  button(box,'Remove',remove)
  obj.items.forEach((child,i)=>{
    const del=()=>{obj.items.splice(i,1);trees()}
    if(child.items)return group(box,child,depth+1,del)
    const row=node('div')
    row.className='ruleRow'
    ruleField(row,child,'frame',[0,...intervals.filter(m=>m>draft.minutes)],m=>m?label(m):'Primary')
    ruleField(row,child,'left',metrics)
    if(period(child.left))ruleField(row,child,'a')
    ruleField(row,child,'op',['>','<','crosses above','crosses below'])
    ruleField(row,child,'right',[...metrics,'Number'])
    if(child.right==='Number')ruleField(row,child,'value')
    else if(period(child.right))ruleField(row,child,'b')
    button(row,'Remove rule',del)
    box.append(row)
  })
}
function trees(){
  el('trees').replaceChildren()
  for(const title of groups){
    const section=node('details'),root=draft.rules[title]
    section.open=!!root
    section.append(node('summary',title+(root?'':' · off')))
    if(root)group(section,root,0,()=>{delete draft.rules[title];trees()})
    else button(section,'Add rules',()=>{draft.rules[title]={join:'AND',items:[leaf()]};trees()})
    el('trees').append(section)
  }
}
const db=new Promise((resolve,reject)=>{
  const req=indexedDB.open('tradelab.research',1)
  req.onupgradeneeded=()=>{for(const name of ['profiles','runs','exposure'])req.result.createObjectStore(name,{keyPath:'id'})}
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
})
async function store(name,method,arg){
  const database=await db
  return new Promise((resolve,reject)=>{
    const tx=database.transaction(name,method==='add'?'readwrite':'readonly')
    const req=tx.objectStore(name)[method](arg)
    tx.oncomplete=()=>resolve(req.result)
    tx.onabort=()=>reject(tx.error)
  })
}
const id=()=>new Date().toISOString()+'-'+crypto.randomUUID()
const safe=action=>async event=>{try{await action(event)}catch(e){message(e.message)}}
async function lists(){
  for(const [box,table] of [['versions','profiles'],['records','runs'],['compare','profiles']]){
    const select=el(box)
    select.replaceChildren(new Option(box==='compare'?'Draft alone':'Select saved '+(box==='versions'?'version':'simulation'),''))
    for(const key of (await store(table,'getAllKeys')).reverse())select.add(new Option(key.split('Z')[0]+' UTC · '+key.slice(61),key))
  }
}
async function version(p){
  const record={id:id()+' '+p.name,app:'1.0.0',p:validate(p)}
  await store('profiles','add',record)
  return record.id
}
el('saveProfile').onclick=safe(async()=>{const key=await version(draft);await lists();el('versions').value=key;message('Saved immutable version '+key)})
el('duplicate').onclick=safe(async()=>{
  if(!el('versions').value)throw Error('Select a saved version first')
  draft=validate((await store('profiles','get',el('versions').value)).p)
  changed();render()
})
el('downloadProfile').onclick=safe(()=>{
  const a=node('a')
  a.download='tradelab-strategy.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify({schema:1,p:validate(draft)},null,2)],{type:'application/json'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
})
el('importProfile').onchange=safe(async()=>{
  const file=el('importProfile').files[0]
  if(!file||file.size>250000)throw Error('Choose a strategy under 250 KB')
  const record=JSON.parse(await file.text())
  if(record.schema!==1)throw Error('Unsupported strategy schema')
  draft=validate(record.p)
  changed();render()
})
window.addEventListener('datasetchange',()=>{source=null;changed()})
window.addEventListener('marketloaded',e=>{source=e.detail})
function identify(){
  if(!data.length)return
  const info=synthetic?{symbol:'Synthetic',venue:'Generated test',minutes:1440}:source
  if(!info)return
  return {...info,count:data.length,from:data[0].t,to:data.at(-1).t}
}
async function fingerprint(rows){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows.map(x=>[x.t,x.o,x.h,x.l,x.c,x.v]))))
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
}
el('run').addEventListener('click',e=>{
  if(!confirm('This reveals the final 20%. Treat any previously inspected dates as exposed. Continue?'))e.stopImmediatePropagation()
},true)
el('run').addEventListener('click',()=>{
  const meta=identify()
  if(!lastResearch||!meta)return
  store('exposure','add',{id:id()+' baseline',venue:meta.venue,symbol:meta.symbol,from:data[Math.floor(data.length*.8)].t,to:end(meta.to,meta.minutes)-1}).catch(()=>message('Baseline exposure log unavailable'))
})
async function run(reveal){
  changed()
  const token=revision,p=validate(structuredClone(draft)),meta=identify()
  if(!meta||meta.symbol!==p.symbol||meta.minutes!==p.minutes)throw Error('Load matching exchange history or select Synthetic / Day for the demo. CSV remains available in the original engine.')
  const total=data.length,b=Math.floor(total*.8)
  const rows=data.slice(0,reveal?total:b)
  const runId=id()+' '+p.name
  message('Checking dataset and saving version…')
  const profile=await version(p)
  meta.hash=await fingerprint(rows)
  const viewed=(await store('exposure','getAll')).some(x=>x.venue===meta.venue&&x.symbol===meta.symbol&&x.to>=data[b]?.t&&x.from<end(meta.to,meta.minutes))
  if(token!==revision)return
  if(reveal&&!confirm((viewed?'Previously exposed dates overlap. Exploratory rerun only. ':'First recorded access here does not prove independence. ')+'Reveal the final 20% for '+profile+'?')){message('Final reveal cancelled');return}
  if(reveal)await store('exposure','add',{id:runId,venue:meta.venue,symbol:meta.symbol,from:data[b].t,to:end(meta.to,meta.minutes)-1})
  if(token!==revision)return
  message('Simulating closed bars in a worker…')
  worker=new Worker(new URL('./research-worker.mjs',import.meta.url),{type:'module'})
  worker.onerror=e=>message(e.message||'Research worker unavailable')
  worker.onmessage=safe(async event=>{
    if(token!==revision)return
    const result=event.data
    worker.terminate();worker=null
    if(result.error)throw Error(result.error)
    const record={id:runId,app:'1.0.0',profile,p,meta,reveal,viewed,result,partitions:result.parts.map(x=>[rows[x.start].t,end(rows[x.limit-1].t,p.minutes)])}
    await store('runs','add',record)
    await lists()
    if(token!==revision)return
    el('records').value=runId
    display(record,rows)
    message('Simulation saved · '+runId)
    showView('research')
  })
  worker.postMessage({rows,p,reveal,total})
}
el('customPreview').onclick=safe(()=>run(false))
el('customFull').onclick=safe(()=>run(true))
el('records').onchange=safe(async()=>{
  if(!el('records').value)return
  const record=await store('runs','get',el('records').value)
  const meta=identify()
  let rows=null
  if(meta&&['venue','symbol','minutes','count','from','to'].every(k=>meta[k]===record.meta[k])){
    const subset=data.slice(0,record.result.parts.at(-1).limit)
    if(await fingerprint(subset)===record.meta.hash)rows=subset
  }
  if(el('records').value===record.id)display(record,rows)
})
render()
lists().catch(()=>message('Private storage unavailable. Enable IndexedDB to save simulations.'))
setupLab({identify,fingerprint,version,store,lists,draft:()=>structuredClone(draft),bars:()=>data})
export const guidedApi={identify,fingerprint,version,lists,store,draft:()=>structuredClone(draft),bars:()=>data}
