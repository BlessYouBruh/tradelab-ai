import {test} from 'node:test'
import {execFileSync} from 'node:child_process'
import {readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
test('all frontend modules parse, including browser-only code',()=>{
 const path=new URL('../assets/',import.meta.url)
 for(const name of readdirSync(path).filter(x=>x.endsWith('.mjs')))execFileSync(process.execPath,['--check',fileURLToPath(new URL(name,path))])
})

