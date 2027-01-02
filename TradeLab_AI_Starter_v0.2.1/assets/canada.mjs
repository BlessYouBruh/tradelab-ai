// Dates are publication labels. Never interpret them as executable intraday prices.
export const endpoint='https://www.bankofcanada.ca/valet/observations/FXUSDCAD,V39079/json?recent=1250'
const key='tradelab.canada.v1'
export function observations(payload,now=Date.now()){
  const input=payload?.observations
  if(!Array.isArray(input)||input.length<2||input.length>3000)throw Error('Unexpected observation count')
  const seen=new Set(),rows=[]
  for(const row of input){
    const d=row.d,time=Date.parse(d)
    if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==d||time>now||seen.has(d))throw Error('Invalid observation date')
    seen.add(d)
    function read(k){
      if(!Object.hasOwn(row,k))return null
      const v=row[k]?.v
      if(typeof v!=='string'||!/^(-?\d+)(\.\d+)?$/.test(v)||!Number.isFinite(+v)||Math.abs(+v)>100)throw Error('Invalid published value')
      return +v
    }
    const fx=read('FXUSDCAD'),rate=read('V39079')
    if(fx!==null&&fx<=0)throw Error('Invalid USD/CAD rate')
    rows.push({d,time,fx,rate})
  }
  const sorted=rows.sort((a,b)=>a.time-b.time)
  if(!sorted.some(x=>x.fx!==null&&x.rate!==null))throw Error('No overlapping daily observations')
  return sorted
}
export function study(rows,threshold=1){
  if(!Number.isFinite(threshold)||threshold<=0||threshold>100)throw Error('Use a move above 0% through 100%.')
  const pairs=[],changes=[],shocks=[]
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    if([a.fx,b.fx,a.rate,b.rate].includes(null)||b.time-a.time>4*86400000)continue
    const change=100*(b.fx-a.fx)/a.fx
    const event={date:b.d,change,bp:Math.round((b.rate-a.rate)*100)}
    pairs.push(event)
    if(event.bp)changes.push(event)
    if(Math.abs(change)+1e-12>=threshold)shocks.push(event)
  }
  const mean=list=>list.length?list.reduce((n,x)=>n+Math.abs(x.change),0)/list.length:null
  return {changes,shocks,n:pairs.length,changed:mean(changes),stable:mean(pairs.filter(x=>!x.bp))}
}
export function setupCanada(el){
  const note=s=>el('canadaNote').textContent=s
  let rows=[],chart,line,lastAttempt=0
  function render(){
    const threshold=el('shockSize').valueAsNumber
    const root=el('canadaReport');root.replaceChildren()
    if(!rows.length)return
    const out=study(rows,threshold),pct=x=>x==null?'unavailable':x.toFixed(3)+'%'
    const fx=rows.filter(r=>r.fx!==null)
    root.textContent=fx.length+' daily USD/CAD values · '+fx[0].d+' to '+fx.at(-1).d+' · latest '+fx.at(-1).fx+
      ' CAD per USD. '+out.n+' comparable intervals. Mean absolute FX move on '+out.changes.length+' target changes was '+pct(out.changed)+
      ', versus '+pct(out.stable)+' on other comparable dates. Large moves at your threshold · '+out.shocks.length+'.'
    for(const [name,list] of [['Overnight target changes',out.changes],['Large currency moves',out.shocks]]){
      const box=document.createElement('details'),title=document.createElement('summary')
      title.textContent=name+' · '+list.length;box.append(title)
      for(const x of list.slice().reverse()){
        const p=document.createElement('p')
        p.textContent=x.date+' · FX '+pct(x.change)+' · target change '+x.bp+' basis points'
        box.append(p)
      }
      root.append(box)
    }
    line.setData(fx.map(r=>({time:r.d,value:r.fx})));chart.timeScale().fitContent()
  }
  async function display(saved,label){
    const next=observations(saved.body)
    if(!chart){
      const {createChart,LineSeries}=await import('./charts.mjs')
      chart=createChart(el('canadaPlot'),{autoSize:true,layout:{background:{color:'#151518'},textColor:'#b4c7da'},grid:{vertLines:{visible:false},horzLines:{color:'#28282d'}}})
      line=chart.addSeries(LineSeries,{color:'#83dce5',priceFormat:{type:'price',precision:4,minMove:.0001}})
    }
    el('shockSize').value='1';rows=next;el('canadaPlot').hidden=false
    note(label+' · Retrieved '+new Date(saved.at).toISOString().slice(0,10)+' UTC. Historical averages only.')
    render()
  }
  const button=el('canadaFetch')
  el('shockSize').onchange=()=>{try{render()}catch(e){note(e.message)}}
  el('canadaClear').onclick=()=>{
    if(!confirm('Remove the Bank of Canada cache and chart from this browser?'))return
    localStorage.removeItem(key);rows=[];line?.setData([]);el('canadaPlot').hidden=true;render();note('Local reference cache cleared.')
  }
  try{
    const saved=JSON.parse(localStorage.getItem(key))
    if(saved)display(saved,'Saved copy').catch(()=>note('Saved data unavailable. Refresh to retry.'))
  }catch{note('Cache unavailable.')}
  button.onclick=async()=>{
    if(Date.now()-lastAttempt<60000)return note('Wait a minute before another request.')
    if(!confirm('Fetch daily USD/CAD and policy history directly from the Bank of Canada? It receives your IP. No strategy or account data is sent.'))return
    button.disabled=el('canadaClear').disabled=true;lastAttempt=Date.now()
    note('Loading published observations…')
    try{
      const r=await fetch(endpoint,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)})
      if(!r.ok)throw Error('HTTP '+r.status)
      const text=await r.text()
      if(text.length>1000000)throw Error('Oversized history')
      const saved={body:JSON.parse(text),at:Date.now()}
      await display(saved,'Bank of Canada')
      try{localStorage.setItem(key,JSON.stringify(saved))}catch{note('Loaded in memory only. Browser storage unavailable.')}
    }catch(e){note('Refresh failed. '+e.message+'. Any previous chart is historical. No other provider was used.')}
    finally{button.disabled=el('canadaClear').disabled=false}
  }
}
