import {readFileSync,writeFileSync,renameSync,existsSync,mkdirSync} from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {MENUS,applyCatalog,revision} from '../src/components/menu/menuData.js'

const root=process.env.CAFE_DATA || path.join(process.env.LOCALAPPDATA||process.env.HOME,'HanmadiCafe')
const file=path.join(root,'catalog.json')
const missed=path.join(root,'missed.json')
export function snapshot(){return {revision,menus:MENUS}}
const key=s=>s.replace(/\s/g,'').toLowerCase()
function value(n){
    if(!Number.isSafeInteger(n)||n<0||n>9999999)throw Error('금액을 0~9,999,999원으로 입력해 주세요.')
    return n
}
function str(s,max=60){
    if(typeof s!=='string'||s.length>max)throw Error('입력 내용을 확인해 주세요.')
    return s.trim()
}
export function validate(rows,previous){
    if(!Array.isArray(rows)||!rows.length||rows.length>100)throw Error('메뉴는 1~100개 등록할 수 있어요.')
    const names=new Map(),ids=new Set()
    let id=Math.max(0,...previous.map(m=>m.id))
    return rows.map(r=>{
        const old=previous.find(m=>m.id===r.id)
        if(r.id!=null&&!old)throw Error('메뉴를 다시 불러와 주세요.')
        const current=old?.id??++id
        if(ids.has(current))throw Error('중복된 메뉴입니다.')
        ids.add(current)
        const name=str(r.name,40)
        const allergens=str(r.allergens,100)
        const category=r.category
        if(!name||!allergens||!r.verified)throw Error('메뉴명, 가격, 알레르기 정보를 확인해 주세요.')
        if(!['coffee','noncoffee','frappe','bakery'].includes(category))throw Error('분류를 선택해 주세요.')
        const temps=['ICE','HOT'].filter(t=>r.temps.includes(t))
        if(category!=='bakery'&&!temps.length)throw Error(name+' 온도를 선택하세요.')
        const aliases=[...new Set([name,...r.aliases.map(a=>str(a,40)).filter(Boolean)])]
        if(aliases.some(a=>!key(a)||!/[가-힣A-Za-z0-9]/.test(a)))throw Error('별칭은 한글, 영문 또는 숫자를 포함해야 합니다.')
        if(aliases.length>20)throw Error('별칭은 메뉴당 19개까지 가능해요.')
        for(const a of aliases){
            if(names.has(key(a))&&names.get(key(a))!==current)throw Error('중복 메뉴명 또는 별칭 • '+a)
            names.set(key(a),current)
        }
        const custom=!old||!!old.custom||old.name!==name
        return {id:current,name,category,aliases,price:value(r.price),allergens,
            temps:category==='bakery'?[]:temps,largeExtra:r.largeExtra===null?null:value(r.largeExtra),
            shotExtra:r.shotExtra===null?null:value(r.shotExtra),soldOut:r.soldOut===true,
            custom,en:custom?'':old.en,badge:custom?'':old.badge,description:str(r.description||'',150)}
    })
}
function persist(dest,obj){
    mkdirSync(root,{recursive:true})
    writeFileSync(dest+'.tmp',JSON.stringify(obj,null,2))
    renameSync(dest+'.tmp',dest)
}
export function saveCatalog(data){
    if(data.revision!==revision)throw Error('다른 창에서 수정했어요. 새로 고침 후 다시 시도해 주세요.')
    const menus=validate(data.menus,MENUS)
    const next={revision:randomUUID(),menus}
    persist(file,next)
    applyCatalog(next)
}
export function loadCatalog(){
    if(existsSync(file))applyCatalog(JSON.parse(readFileSync(file,'utf8')))
}
export function misses(){
    return existsSync(missed)?JSON.parse(readFileSync(missed,'utf8')):[]
}
export function recordMiss(text){
    if(!text||text.length>60||/[\d]{5}|@|https?:/.test(text))return
    const list=misses()
    const count=(list.find(x=>x.text===text)?.count||0)+1
    persist(missed,[{text,count},...list.filter(x=>x.text!==text)].slice(0,60))
}
export function dismiss(text){
    persist(missed,misses().filter(x=>x.text!==text))
}
