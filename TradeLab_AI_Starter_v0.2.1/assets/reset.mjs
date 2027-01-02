import {keys,snapshot,encode} from './backup.mjs'
const note=document.getElementById('notice')
document.getElementById('saveFirst').onclick=async()=>{
  try{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([await encode(await snapshot())],{type:'application/json'}))
    link.download='TradeLab-before-reset.json';link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),5000)
    note.textContent='Check the backup download before erasing.'
  }catch(e){note.textContent='Backup failed. '+e.message+' Return to the dashboard before erasing.'}
}
document.getElementById('erase').onclick=async()=>{
  if(!confirm('Permanently delete all TradeLab records on this origin? Separately remove any Windows practice authorization under Online data before resetting.'))return
  try{
    for(const db of ['paper','guided','research','experiments','market','tape'])await new Promise((ok,fail)=>{
      const req=indexedDB.deleteDatabase('tradelab.'+db)
      req.onblocked=()=>note.textContent='Waiting for other TradeLab tabs to close.'
      req.onsuccess=ok;req.onerror=fail
    })
    for(const k of Object.keys(localStorage))if(k==='tradelab.alerts20'||k==='tradelab.center17'||k==='tradelab.contractStudies.v1'||k==='tradelab.contractStudies.v1.count'||keys.includes(k)||k==='tradelab.tour'||k==='tradelab.canada.v1'||/^(tradelab\.ohlc\.v1\.|view\.Kraken\|spot\|)/.test(k))localStorage.removeItem(k)
    note.textContent='Local records erased. Return to the dashboard.'
  }catch{note.textContent='Reset incomplete. Close other tabs and retry.'}
}
