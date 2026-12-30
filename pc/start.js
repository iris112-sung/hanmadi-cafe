import {startOwner,ownerOperation} from './owner.js'
import {loadCatalog,snapshot,recordMiss} from './catalog.js'
import http from 'node:http'
import {spawn} from 'node:child_process'
import {createHmac,timingSafeEqual} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {runModel} from './model.js'

const folder=path.dirname(fileURLToPath(import.meta.url))
const config=path.join(process.env.LOCALAPPDATA || process.env.HOME,'HanmadiCafe')
const secret=!process.env.CAFE_URL ? null : process.env.CAFE_RELAY_KEY||fs.readFileSync(path.join(config,'relay.secret'),'utf8').trim()
const project=process.env.CAFE_URL
const port=Number(process.env.CAFE_BRIDGE_PORT||29871)
const sign=value=>createHmac('sha256',secret).update(value)
loadCatalog()
let refresh=()=>{}
const tasks=new Set()
const used=new Map()
let count=0,windowStart=0

async function dispatch(req,res){
    const op=req.url.split('/')[2]
    const end=(status,obj)=>res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(obj))
    const ownerOps=['owner-data','owner-read-png','owner-read-jpg','owner-read-xlsx','owner-draft','owner-save','owner-dismiss']
    const ownerRequest=ownerOps.includes(op)
    if((ownerRequest&&!project)||(!ownerRequest&&!['listen','order','status','speak','menu'].includes(op))||req.url!=='/kiosk/'+op||req.method!==(['menu','status','owner-data'].includes(op)?'GET':'POST'))return end(404,{})
    try{
        const parts=[]
        let size=0
        for await(const chunk of req){
            size+=chunk.length
            if(size>(op.startsWith('owner-read-')?4000000:ownerRequest?150000:op==='listen'?960000:14000))return end(413,{})
            parts.push(chunk)
        }
        const bytes=Buffer.concat(parts)
        if(project){
            const time=req.headers['x-hanmadi-time']
            const sig=req.headers['x-hanmadi-auth']||''
            if(!/^\d{13}$/.test(time)||Math.abs(Date.now()-Number(time))>75000||
                !/^[a-f0-9]{64}$/.test(sig)||used.has(sig)||
                !timingSafeEqual(sign(op+'|'+time+'|').update(bytes).digest(),Buffer.from(sig,'hex')))return end(403,{})
            for(const [k,t] of used)if(t<Date.now()-80000)used.delete(k)
            used.set(sig,Date.now())
        }
        if(ownerRequest){
            try{return end(200,await ownerOperation(op.slice(6),bytes,refresh))}
            catch(e){return end(400,{error:e.message})}
        }
        if(op==='menu')return end(200,snapshot())
        if(Date.now()-windowStart>60000){count=0;windowStart=Date.now()}
        if(op!=='status'&&(count++>=75||tasks.size>=4))return end(429,{})
        const payload=op==='listen'?bytes:JSON.parse(bytes.toString()||'{}')
        const task=runModel(op,payload)
        tasks.add(task)
        let result
        try{result=await task}finally{tasks.delete(task)}
        if(op==='order'&&result.action==='unknown')recordMiss(payload.text)
        if(op==='speak')return res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store'}).end(result)
        end(200,result)
    }catch{end(503,{error:'로컬 주문 모델이 응답하지 않아요.'})}
}
function tunnel(){
    const ssh=spawn('ssh.exe',['-F','NUL','-o','IdentityAgent=none','-o','IdentitiesOnly=yes','-o','IdentityFile=none',
      '-o','StrictHostKeyChecking=accept-new','-o','UserKnownHostsFile='+path.join(config,'hosts-pinggy').replaceAll('\\','/'),
      '-o','ExitOnForwardFailure=yes','-o','ServerAliveInterval=25','-o','ServerAliveCountMax=3','-o','ConnectTimeout=12',
      '-o','NumberOfPasswordPrompts=1','-T','-R','0:127.0.0.1:'+port,'-p','443','anonymous@a.pinggy.io'],
      {windowsHide:true,env:{...process.env,SSH_ASKPASS_REQUIRE:'force',SSH_ASKPASS:path.join(folder,'blank.cmd')}})
    let registered=false,timer,output=''
    ssh.stdout.on('data',chunk=>{
        output=(output+chunk.toString()).slice(-1500)
        const host=output.match(/https:\/\/(?!(?:dashboard|admin|console|account)\.)([a-z0-9-]+\.(?:a\.)?(?:free\.)?pinggy\.(?:net|link|online|pro|host|site|io))\b/i)?.[1]
        if(!host||registered||host.startsWith('admin.'))return
        registered=true
        async function announce(){
            clearTimeout(timer)
            const stamp=Date.now()
            const menu=snapshot()
            try{
                const r=await fetch(project+'/api/voice?op=connect',{method:'POST',headers:{'Content-Type':'application/json'},
                  body:JSON.stringify({host,stamp,menu,signature:sign(host+'|'+stamp+'|'+JSON.stringify(menu)).digest('hex')}),signal:AbortSignal.timeout(10000)})
                console.log(new Date().toISOString(),'Vercel',r.status)
                if(ssh.exitCode===null&&!ssh.signalCode)timer=setTimeout(announce,r.ok?90000:15000)
            }catch{if(ssh.exitCode===null&&!ssh.signalCode)timer=setTimeout(announce,15000)}
        }
        refresh=announce
        announce()
    })
    ssh.on('exit',()=>{refresh=()=>{};clearTimeout(timer);setTimeout(tunnel,12000)})
    const kill=()=>ssh.kill()
    process.once('exit',kill)
    ssh.once('exit',()=>process.off('exit',kill))
}
http.createServer(dispatch).listen(port,'127.0.0.1',()=>{
    console.log('Hanmadi local bridge :'+port)
    startOwner(()=>refresh(),secret)
    if(project)tunnel()
})



