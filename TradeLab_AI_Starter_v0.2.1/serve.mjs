import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const types={txt:'text/plain',js:'text/javascript',mjs:'text/javascript',html:'text/html',css:'text/css',webmanifest:'application/manifest+json',png:'image/png'}
export function serve(prefix='/',worker=()=>null){
  return createServer(async(req,res)=>{
    try{
      const path=req.url.slice(prefix.length)||'index.html'
      if(!req.url.startsWith(prefix)||! /^(index\.html|sw\.js|manifest\.webmanifest|assets\/[\w.-]+)$/.test(path))throw Error()
      const bytes=(path==='sw.js'&&worker())||await readFile(new URL(path,import.meta.url))
      res.writeHead(200,{'X-TradeLab':'0.10.0','Content-Type':types[path.split('.').pop()],'Cache-Control':'no-cache'})
      res.end(bytes)
    }catch{res.writeHead(404).end()}
  })
}
if(import.meta.main)serve().listen(8000,'127.0.0.1',()=>console.log('http://127.0.0.1:8000/'))
