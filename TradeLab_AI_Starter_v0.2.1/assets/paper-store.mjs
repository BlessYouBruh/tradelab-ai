let database
function open(){
  return database??=new Promise((ok,fail)=>{
    const r=indexedDB.open('tradelab.paper',1)
    r.onupgradeneeded=()=>{
      r.result.createObjectStore('accounts',{keyPath:'id'})
      r.result.createObjectStore('events',{keyPath:'id'})
    }
    r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)
  })
}
export async function loadAccounts(){
  const db=await open()
  return new Promise((ok,fail)=>{
    const tx=db.transaction(['accounts','events'])
    const accounts=tx.objectStore('accounts').getAll(),events=tx.objectStore('events').getAll()
    tx.oncomplete=()=>{
      const byId=new Map(accounts.result.map(a=>[a.id,{...a,events:[]}]))
      for(const e of events.result)byId.get(e.account)?.events.push(e)
      for(const a of byId.values())a.events.sort((x,y)=>x.sequence-y.sequence)
      ok([...byId.values()].sort((a,b)=>b.created-a.created))
    }
    tx.onabort=()=>fail(tx.error)
  })
}
// The account checkpoint and new append-only events commit together.
// Compare the revision inside the transaction to reject stale tabs.
let tail=Promise.resolve()
export function persist(a){
  const revision=a.revision++,offset=a.persisted||0
  a.persisted=a.events.length
  const {events,...data}=a
  const snapshot=structuredClone(data)
  const additions=structuredClone(events.slice(offset)).map((e,i)=>({...e,account:a.id,sequence:offset+i}))
  return tail=tail.catch(()=>{}).then(async()=>{
    const db=await open()
    return new Promise((ok,fail)=>{
      const tx=db.transaction(['accounts','events'],'readwrite'),accounts=tx.objectStore('accounts')
      const req=accounts.get(a.id)
      tx.onabort=()=>fail(tx.error||Error('Account changed in another tab. Reload to review.'))
      tx.oncomplete=ok
      req.onsuccess=()=>{
        if((req.result?.revision??0)!==revision)return tx.abort()
        accounts.put(snapshot)
        for(const e of additions)tx.objectStore('events').add(e)
      }
    })
  })
}
