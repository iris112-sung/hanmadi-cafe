const byId=id=>document.getElementById(id)
const remote=location.pathname.startsWith('/owner')
const status=msg=>{byId(byId('login').hidden?'status':'login-status').textContent=msg}
let revision
function showLogin(){
    byId('manager').hidden=true
    byId('login').hidden=false
    byId('logout').hidden=true
    byId('login-code').focus()
}
async function api(path,body){
    const [op,query]=path.split('?')
    const url=remote?'/api/owner?op='+encodeURIComponent(op)+(query?'&'+query:''):'/'+path
    const file=body instanceof File
    if(file&&body.size>(remote?4000000:8000000))throw Error((remote?'4':'8')+' MB 이하 파일을 선택해 주세요.')
    const res=await fetch(url,body!==undefined?{method:'POST',credentials:'same-origin',headers:{'X-Owner':'1','Content-Type':file?'application/octet-stream':'application/json'},body:file?body:JSON.stringify(body)}:{credentials:'same-origin',cache:'no-store'})
    if(res.status===413)throw Error((remote?'4':'8')+' MB 이하 파일을 선택해 주세요.')
    const data=await res.json().catch(()=>({}))
    if(res.status===401&&remote)showLogin()
    if(!res.ok)throw Error(data.error||'매장 PC 연결을 확인해 주세요.')
    return data
}
function row(m,fresh=false){
    const el=byId('row').content.firstElementChild.cloneNode(true)
    const get=name=>el.querySelector('[name="'+name+'"]')
    el.menuId=m.id
    const options=el.querySelector('.body')
    const toggle=open=>{
        options.hidden=!open
        el.querySelector('.expand').setAttribute('aria-expanded',String(open))
        el.querySelector('.expand').textContent=open?'접기':'수정'
    }
    toggle(fresh)
    el.querySelector('.expand').onclick=()=>toggle(options.hidden)
    el.querySelector('.delete').onclick=()=>{
        if(!get('name').value||confirm(get('name').value+' 메뉴를 목록에서 뺄까요? 저장하면 적용됩니다.')){
            el.remove()
            updateCount()
        }
    }
    for(const k of ['name','price','description','category','allergens','largeExtra','shotExtra'])get(k).value=m[k]??''
    get('aliases').value=m.aliases.filter(a=>a!==m.name).join(', ')
    get('soldOut').checked=m.soldOut
    get('ice').checked=m.temps.includes('ICE')
    get('hot').checked=m.temps.includes('HOT')
    get('verified').checked=!fresh
    el.oninput=e=>{
        if(['price','allergens','name'].includes(e.target.name)){
            get('verified').checked=false
            toggle(true)
        }
        status('저장할 변경 사항이 있어요.')
    }
    el.addEventListener('invalid',()=>toggle(true),true)
    el.values=()=>{
        const values=Object.fromEntries(fields(el))
        return {...values,id:el.menuId,temps:[get('ice').checked?'ICE':'',get('hot').checked?'HOT':''].filter(Boolean),
            aliases:get('aliases').value.split(','),soldOut:get('soldOut').checked,verified:get('verified').checked}
    }
    return el
}
function* fields(el){
    for(const f of el.querySelectorAll('[name]')){
        if(f.type==='checkbox')continue
        yield [f.name,f.type==='number'?(f.value===''?null:f.valueAsNumber):f.value]
    }
}
function updateCount(){
    byId('size').textContent=byId('rows').childElementCount
}
function renderMisses(list){
    byId('count').textContent=list.length
    byId('misses').replaceChildren()
    for(const entry of list){
        const group=document.createElement('div')
        const input=document.createElement('input')
        input.value=entry.text
        const select=document.createElement('select')
        for(const el of byId('rows').children){
            const name=el.querySelector('[name=name]').value
            select.add(new Option(name,name))
        }
        const add=document.createElement('button')
        add.textContent='별칭 추가 ('+entry.count+'회)'
        add.onclick=()=>{
            const el=byId('rows').children[select.selectedIndex]
            if(!el||!input.value.trim())return
            const field=el.querySelector('[name=aliases]')
            field.value=[field.value,input.value.trim()].filter(Boolean).join(', ')
            if(el.querySelector('.body').hidden)el.querySelector('.expand').click()
            field.focus()
            status('별칭을 추가했어요. 검토하고 저장해 주세요.')
        }
        const discard=document.createElement('button')
        discard.textContent='기록 삭제'
        discard.onclick=async()=>renderMisses((await api('dismiss',{text:entry.text})).misses)
        group.append(input,select,add,discard)
        byId('misses').append(group)
    }
}
function load(data){
    byId('manager').hidden=false
    byId('login').hidden=true
    byId('logout').hidden=!remote
    revision=data.revision
    byId('customer-link').href=data.customerUrl
    byId('rows').replaceChildren(...data.menus.map(m=>row(m)))
    byId('replace').checked=false
    updateCount()
    renderMisses(data.misses)
}
byId('new').onclick=()=>{
    const el=row({aliases:[],category:'coffee',temps:['ICE','HOT']},true)
    byId('rows').prepend(el)
    el.querySelector('input').focus()
    updateCount()
}
byId('file').onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    status('메뉴판을 읽고 있어요…')
    try{
        const type=file.name.split('.').pop().toLowerCase().replace('jpeg','jpg')
        byId('source').value=(await api('read?type='+type,file)).text
        status('읽은 내용을 확인하고 AI 초안을 만들어 주세요.')
    }catch(err){status(err.message)}
}
byId('draft').onclick=async()=>{
    const text=byId('source').value.trim()
    if(!text)return status('사진이나 엑셀을 선택하거나 메뉴를 입력해 주세요.')
    byId('draft').disabled=true
    status('매장 PC에서 초안을 만드는 중입니다…')
    try{
        const data=await api('draft',{text})
        const rows=data.menus.map(m=>row(m,true))
        byId('rows').prepend(...rows)
        updateCount()
        rows[0].scrollIntoView({block:'center'})
        status(rows.length+'개 초안이 생겼어요. 가격과 알레르기를 확인해 주세요.')
    }catch(err){status(err.message)}
    finally{byId('draft').disabled=false}
}
byId('replace').onchange=e=>{
    for(const el of byId('rows').children){
        el.hidden=!!el.menuId&&e.target.checked
        for(const f of el.querySelectorAll('input,select'))f.disabled=el.hidden
    }
}
byId('form').onsubmit=async e=>{
    e.preventDefault()
    const menus=Array.from(byId('rows').children).filter(el=>!el.hidden).map(el=>el.values())
    if(byId('replace').checked&&!confirm('기존 메뉴를 이번에 등록한 메뉴로 교체할까요?'))return
    byId('save').disabled=true
    try{
        load(await api('save',{revision,menus}))
        status('저장했어요. 주문 시작 화면에서 새로고침하면 반영됩니다.')
    }catch(err){status(err.message)}
    finally{byId('save').disabled=false}
}
async function refreshCode(){
    try{
        const access=await api('login-code')
        if(!access.code)return
        byId('remote-access').hidden=false
        byId('remote-code').textContent=access.code
        byId('remote-link').href=access.url
    }catch{ /* 로컬 메뉴 관리는 계속 이용할 수 있어요. */ }
}
byId('copy-code').onclick=async()=>{
    try{await navigator.clipboard.writeText(byId('remote-code').textContent);status('로그인 코드를 복사했어요.')}
    catch{status('화면의 로그인 코드를 직접 복사해 주세요.')}
}
byId('login-form').onsubmit=async e=>{
    e.preventDefault()
    const button=e.target.querySelector('button')
    button.disabled=true
    try{
        await api('login',{code:byId('login-code').value.trim()})
        byId('login-code').value=''
        load(await api('data'))
    }catch(err){status(err.message)}
    finally{button.disabled=false}
}
byId('logout').onclick=async()=>{
    try{await api('logout',{});showLogin();status('로그아웃했어요.')}
    catch(err){status(err.message)}
}
if(remote)byId('file-limit').textContent='최대 4 MB'
api('data').then(load).catch(err=>{
    if(remote)showLogin()
    else byId('manager').hidden=false
    status(err.message)
})
if(!remote){refreshCode();setInterval(refreshCode,30000)}
