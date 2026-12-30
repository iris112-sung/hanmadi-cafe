import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const root=path.dirname(fileURLToPath(import.meta.url))

const node=process.execPath
const env={...process.env,CAFE_URL:process.env.CAFE_URL||'https://hanmadi-cafe.vercel.app',NODE_USE_SYSTEM_CA:'1'}
if(!env.CAFE_RELAY_KEY && !fs.existsSync(path.join(env.LOCALAPPDATA,'HanmadiCafe','relay.secret')))throw Error('relay.secret 설정이 필요해요.')
const net=await import('node:net')
const running=await new Promise(resolve=>{
    const sock=net.connect(Number(env.CAFE_BRIDGE_PORT||29871),'127.0.0.1')
    sock.on('connect',()=>{sock.end();resolve(true)})
    sock.on('error',()=>resolve(false))
})
if(running){
   console.log('Hanmadi Cafe 중계기가 이미 켜져 있어요.')
   process.exit(0)
}
const child=spawn(node,[path.join(root,'launch.js')],{cwd:root,env,stdio:'inherit',windowsHide:true})
child.once('exit',code=>process.exit(code||0))
process.on('exit',()=>child.kill())



