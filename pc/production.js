import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const root=path.dirname(fileURLToPath(import.meta.url))

const node=process.execPath
const env={...process.env,CAFE_URL:process.env.CAFE_URL||'https://hanmadi-cafe.vercel.app',NODE_USE_SYSTEM_CA:'1'}
if(!env.CAFE_RELAY_KEY && !fs.existsSync(path.join(env.LOCALAPPDATA,'HanmadiCafe','relay.secret')))throw Error('relay.secret 설정이 필요해요.')
const child=spawn(node,[path.join(root,'launch.js')],{cwd:root,env,stdio:'inherit',windowsHide:true})
child.once('exit',code=>process.exit(code||0))
process.on('exit',()=>child.kill())


