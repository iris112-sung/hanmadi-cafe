import { getCache } from '@vercel/functions'
import { createHmac, timingSafeEqual } from 'node:crypto'

const routes = ['status', 'order', 'listen', 'speak']
const key = process.env.CAFE_RELAY_KEY
const allowedHost = /^(?!(?:dashboard|admin|console|account)\.)[a-z0-9-]+\.(?:a\.)?(?:free\.)?pinggy\.(?:net|link|online|pro|host|site|io)$/i
const fail = (res, status, error) => res.status(status).json({error})

export default async function handler(req,res) {
    res.setHeader('Cache-Control','no-store')
    if (!key) return fail(res,503,'AI가 준비 중이에요.')
    const cache=getCache()
    const op=req.query.op
    if(op==='connect' && req.method==='POST'){
        const {host,stamp,menu,signature}=req.body||{}
        if(typeof host!=='string'||!allowedHost.test(host)||!Number.isSafeInteger(stamp)||
            Math.abs(Date.now()-stamp)>120000||!/^[a-f0-9]{64}$/.test(signature||'')||
            typeof menu?.revision!=='string'||!Array.isArray(menu.menus)||!menu.menus.length||menu.menus.length>100)return fail(res,403,'Invalid registration')
        const mac=createHmac('sha256',key).update(host+'|'+stamp+'|'+JSON.stringify(menu)).digest()
        if(!timingSafeEqual(mac,Buffer.from(signature,'hex')))return fail(res,403,'Invalid registration')
        await cache.set('cafe-catalog',menu,{ttl:604800})
        await cache.set('cafe-host',host,{ttl:300})
        return res.status(200).json({registered:true})
    }
    if(op==='menu' && req.method==='GET'){
        const data=await cache.get('cafe-catalog')
        return data?res.status(200).json(data):fail(res,503,'메뉴판 연결을 기다리는 중이에요.')
    }
    if(!routes.includes(op)||req.method!==(op==='status'?'GET':'POST'))return fail(res,404,'Unknown operation')
    if(req.headers['sec-fetch-site']==='cross-site')return fail(res,403,'Same origin only')
    const host=await cache.get('cafe-host')
    if(!host||!allowedHost.test(host))return fail(res,503,'매장 PC가 연결되지 않았어요. 터치로 주문해 주세요.')
    const pcm=op==='listen'
    const data=op==='status'?undefined:pcm?req.body:JSON.stringify(req.body)
    if(data && (typeof data!=='string'&&!Buffer.isBuffer(data)||data.length>(pcm?960000:14000)))return fail(res,413,'입력이 너무 길어요.')
    const stamp=Date.now()
    const signature=createHmac('sha256',key).update(op+'|'+stamp+'|').update(data||'').digest('hex')
    try{
        const response=await fetch('https://'+host+'/kiosk/'+op,{
            method:req.method,redirect:'error',headers:{'Content-Type':pcm?'application/octet-stream':'application/json',
            'X-Hanmadi-Time':String(stamp),'X-Hanmadi-Auth':signature},body:data,
            signal:AbortSignal.timeout(op==='status'?4500:45000)})
        if(!response.ok)return fail(res,response.status===429?429:503,'매장 AI가 바빠요. 잠시 후 다시 시도해 주세요.')
        if(op==='speak'){
            res.setHeader('Content-Type','audio/wav')
            return res.end(Buffer.from(await response.arrayBuffer()))
        }
        return res.status(200).json(await response.json())
    }catch{return fail(res,503,'매장 PC와 연결이 끊겼어요. 터치로 주문해 주세요.')}
}

