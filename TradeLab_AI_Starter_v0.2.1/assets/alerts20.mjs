export function journal(storage){
 const key='tradelab.alerts20',prefs={sound:false,volume:10,filter:'',cool:5,forming:false,minutes:1},seen=new Set()
 let history=[],times={},saved=true
 try{
  const x=JSON.parse(storage.getItem(key))
  if(x?.prefs&&Array.isArray(x.ids)&&Array.isArray(x.history)){
   for(const k of Object.keys(prefs))if(typeof x.prefs[k]===typeof prefs[k])prefs[k]=x.prefs[k]
   for(const id of x.ids.slice(-1000))seen.add(id)
   history=x.history.slice(0,100).filter(e=>e&&['id','contract','state','uid'].every(k=>typeof e[k]==='string')&&Number.isSafeInteger(e.available)&&Math.abs(e.available)<8e15);times=x.times&&typeof x.times==='object'&&!Array.isArray(x.times)?x.times:{}
  }
 }catch{}
 if(!(prefs.cool>=0&&prefs.cool<=150))prefs.cool=5
 if(!(prefs.volume>=0&&prefs.volume<=100))prefs.volume=10
 if(![1,2,3,5,10].includes(prefs.minutes))prefs.minutes=1
 function save(){
  try{storage.setItem(key,JSON.stringify({prefs,ids:[...seen].slice(-1000),history,times}));saved=true}catch{saved=false}
 }
 function send(e,enabled){
  const critical=['SUSPENDED','EXIT','NO TRADE','offline','online','closed','risk','review','invalidated','failed'].includes(e.state)
  if(!enabled||seen.has(e.uid)||!critical&&(e.state==='forming'&&!prefs.forming||prefs.filter&&e.id!==prefs.filter&&e.id!=='strategy'))return false
  const group=[e.source,e.revision,e.contract,e.minutes,e.id,e.side,e.state].join('|')
  // Consumed even when muted by cooldown. Rewinding must not surface older notices.
  seen.add(e.uid)
  if(seen.size>1000)seen.delete(seen.values().next().value)
  if(!critical&&Math.abs(e.available-times[group])<prefs.cool*60000){save();return false}
  times[group]=e.available
  history.unshift({uid:e.uid,id:e.id,state:e.state,contract:e.contract,minutes:e.minutes,available:e.available,detected:e.detected,side:e.side,source:e.source,mode:e.source==='FirstRate'?'historical replay':e.source==='Synthetic'?'demo':'monitor',read:false})
  history.length=Math.min(100,history.length)
  save();return true
 }
 return {send,prefs,save,get saved(){return saved},history,clear(){history.length=0;save()},read(){history.forEach(x=>x.read=true);save()}}
}
