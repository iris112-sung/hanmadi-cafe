import ports from './ports.cjs'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const home=path.dirname(fileURLToPath(import.meta.url))
const modelDir=process.env.CAFE_MODELS||path.resolve(home,'../../../work')
const pathTo=file=>path.join(modelDir,file)
const active=[]
function launch(bin,args){
    const child=spawn(bin,args,{stdio:'inherit',windowsHide:true})
    child.on('error',e=>{console.error(e.message);process.exit(1)})
    child.once('exit',code=>process.exit(code||0))
    active.push(child)
}
process.once('exit',()=>active.forEach(p=>p.kill()))
async function check(url){
    try{return (await fetch(url,{signal:AbortSignal.timeout(3500)})).ok}catch{return false}
}
if(!(await check('http://127.0.0.1:'+ports.runtime+'/health'))){
    const assets=['llama/llama-server.exe','q3.gguf','stt/Release/whisper-server.exe','turbo.bin','py/python.exe','tts']
    const missing=assets.filter(name=>!fs.existsSync(pathTo(name)))
    if(missing.length)throw Error('CAFE_MODELS 폴더에서 필요한 파일을 찾지 못했습니다. '+missing.join(', '))
    launch(process.execPath,[path.join(home,'runtime.cjs')])
}
for(let retry=0;retry<60;retry++){
    if(await check('http://127.0.0.1:'+ports.runtime+'/health') && await check('http://127.0.0.1:'+ports.runtime+'/voice-health')){
        launch(process.execPath,[path.join(home,'start.js')])
        break
    }
    if(retry===59)throw Error('모델 서버를 확인하세요.')
    await new Promise(done=>setTimeout(done,2000))
}
