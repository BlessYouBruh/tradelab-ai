if(typeof window!=='undefined')window.displayStamp=stamp
const key='tradelab.zone'
const zones={'America/Toronto':'Toronto',UTC:'UTC','':'Device local','America/Chicago':'CME · Chicago','America/New_York':'New York','Asia/Manila':'Philippines'}
export let zone='America/Toronto'
if(typeof window!=='undefined')try{const v=localStorage.getItem(key);if(v!==null&&Object.hasOwn(zones,v))zone=v}catch{}
const cache=new Map()
export function stamp(t,z=zone){
  if(!cache.has(z))cache.set(z,new Intl.DateTimeFormat('sv-SE',{timeZone:z||undefined,dateStyle:'short',timeStyle:'medium'}))
  const date=new Date(t),wall=cache.get(z).format(date)
  const offset=Math.round((Date.parse(wall.replace(' ','T')+'Z')-date.getTime())/60000)
  return wall+' UTC'+(offset<0?'-':'+')+String(Math.floor(Math.abs(offset)/60)).padStart(2,'0')+':'+String(Math.abs(offset)%60).padStart(2,'0')
}
export const dayKey=t=>stamp(t).slice(0,10)
export function bindZone(box,refresh=()=>{}){
  box.replaceChildren(...Object.entries(zones).map(([k,v])=>new Option(v,k)))
  const sync=()=>{box.value=zone;refresh()}
  box.value=zone
  box.onchange=()=>{
    zone=box.value
    try{localStorage.setItem(key,zone)}catch{}
    window.dispatchEvent(new Event('displayzone'))
  }
  window.addEventListener('displayzone',sync)
}
