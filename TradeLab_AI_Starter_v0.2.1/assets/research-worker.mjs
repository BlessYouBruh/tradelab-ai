import {run} from './simulator.mjs'
self.onmessage=({data:{rows,p,reveal,total}})=>{
  try{self.postMessage(run(rows,p,reveal,total))}
  catch(e){self.postMessage({error:e.message})}
}
