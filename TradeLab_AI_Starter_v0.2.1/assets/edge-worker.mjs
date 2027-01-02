import {search} from './edge.mjs'
onmessage=({data})=>{
  const t=performance.now()
  try{
    const result=search(data,trial=>postMessage({trial}))
    postMessage({...result,ms:performance.now()-t})
  }catch(e){postMessage({error:e.message})}
}
