import {serve} from './serve.mjs'
import {spawn} from 'node:child_process'
const url='http://127.0.0.1:8000/'
export async function start(port=8000){
  const server=serve()
  try{
    await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
    return server
  }catch(error){
    if(error.code!=='EADDRINUSE')throw error
    const res=await fetch('http://127.0.0.1:'+port+'/',{redirect:'error',signal:AbortSignal.timeout(2500)})
    // A running v0.3 loopback server can serve the upgraded files without a restart.
    if(res.ok&&res.headers.get('x-tradelab')==='1.0.0-beta.1')return null
    const page=res.ok&&/text\/html/i.test(res.headers.get('content-type'))?await res.text():''
    if(!page.includes('<title>TradeLab AI | Research prototype</title>')||!page.includes('assets/feed.mjs')||!page.includes('v1.0.0-beta.1'))
      throw Error('Port in use by another service. Free port 8000 and retry.')
    return null
  }
}
if(import.meta.main){
  try{
    const server=await start()
    console.log(server?'TradeLab started. Keep this window open. Ctrl+C stops the server.':'TradeLab is already running.')
    console.log(url)
    if(!process.argv.includes('--no-open') && process.env.TRADELAB_NO_OPEN!=='1'){
      const child=spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore',detached:true})
      child.on('error',()=>console.error('Open the address above in your browser.'))
      child.unref()
    }
  }catch(e){console.error(e.message);process.exitCode=1}
}
