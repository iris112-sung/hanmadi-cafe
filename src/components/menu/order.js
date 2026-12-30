import { MENUS, defaults, lineKey, total, parseOrder, countPattern, readCount, findMenu } from './menuData.js'

export function normalizeItem(raw) {
    const menu = MENUS.find(m => m.id === raw?.id)
    if (!menu) throw Error('메뉴판에 있는 이름으로 다시 말씀해 주세요.')
    const item = { ...defaults(menu), id:menu.id }
    const { temperature, shots=0, quantity=1, size='Regular' } = raw
    if (temperature && !menu.temps.includes(temperature)) throw Error(menu.name+'의 온도 옵션을 확인해 주세요.')
    if (!Number.isInteger(quantity) || quantity<1 || quantity>99) throw Error('수량은 1~99개로 말씀해 주세요.')
    if (![0,1,2].includes(shots) || (shots && menu.shotExtra==null)) throw Error('이 메뉴의 옵션을 확인해 주세요. 최대 두 샷까지 추가할 수 있어요.')
    if (!['Regular','Large'].includes(size) || (size==='Large' && menu.largeExtra==null)) throw Error('크기를 다시 확인해 주세요.')
    Object.assign(item,{quantity,shots,size,temperature:temperature||item.temperature})
    return {...item,key:lineKey(item.id,item)}
}

export function mergeItems(cart, incoming) {
    const map = new Map()
    for(const raw of [...cart,...incoming]){
        const line=normalizeItem(raw)
        line.quantity+=(map.get(line.key)?.quantity??0)
        if(line.quantity>99)throw Error('메뉴별 최대 수량은 99개예요.')
        map.set(line.key,line)
    }
    return [...map.values()]
}


const compact = s => s.normalize('NFKC').replace(/[\s,.!?~。]/g,'').toLowerCase()
const qtyPattern = new RegExp('('+countPattern+')(?:개|잔|조각|병|컵|인분|(?=빼|추가|줘|주세요)|(?=으로|로바|만$)|$)')
const price = cart => total(cart).toLocaleString('ko-KR')+'원'
const unit = m => m.temps.length?'잔':'개'
const stopVoice = /^(?:그만(?:할래|할게|할께|해|해주세요|하고싶어|요)?|잠깐만?|됐어요|음성(?:주문|인식)?(?:취소|중지|종료)(?:해줘|해주세요)?|말하기(?:취소|중지|그만)(?:해줘|해주세요)?|취소(?:해줘|해주세요)?|결[제재]취소|아니요?|아뇨)$/

export function intent(text,found) {
    const s=compact(text)
    const hasMenu=(found??matchMenu(s).found).length>0
    if(stopVoice.test(s)||/(?:음성(?:주문|인식)?|말하기)(?:를|을)?(?:취소|중지|종료|그만)/.test(s)||/(?:그만|그만할게|그만할래|그만하고싶어|그만해줘|그만해주세요|취소할래|취소할게|잠깐만)(?:요)?$/.test(s))return 'stop'
    if(/^(장바구니|주문|전부|모두|전체|다)(를|을)?(전부|모두|전체|다)?(비워|취소|지워|삭제)(줘|해줘|주세요|해 주세요)?$/.test(s))return 'clear'
    if(/추천/.test(s)&&/말고/.test(s)&&!/주문|결[제재]|계산/.test(s))return 'recommend'
    if(/말고|하지마|하지않|안담|안할|안해|안줘|넣지마|안살|안먹|안시|주지마|결[제재]취소|미결[제재]|결[제재]안/.test(s))return 'ask'
    const menuRequest=hasMenu&&/(?:주문(?:할게|할께|할래|하겠|해줘|해주세요|하고싶|해요)|주실수있|주실래|주실수있을|받을수있|주세요|주십시오|부탁)/.test(s)
    if(/얼마|가격|합계|총액|알려줘|뭐담|됐나요|되었나요|했나요|완료됐는지/.test(s)||!menuRequest&&/있나요|있어요/.test(s))return 'info'
    if(/결[제재](?:가|를|는|은)?(?:완료|해줘|해주세요|해주라|해주시겠어요|해달라|할게|할께|하겠|하기|해|해요|끝|진행|부탁)|계산(?:해줘|해주세요|할게|할께|완료|해요)|주문(?:을|이|는)?(?:완료|확정|끝|접수|진행|마칠)/.test(s)||/^(?:결[제재]|계산|확정)$/.test(s))return 'complete'
    if(/주문확인|주문내역확인|이대로|그대로주문|이렇게주문/.test(s)||!hasMenu&&/주문(할게|할께|하겠|할래)|주문해줘|주문해주세요/.test(s))return 'checkout'
    if(/주문내역/.test(s))return 'info'
    if(/빼|취소|삭제|지워|제거|빼기/.test(s))return 'remove'
    if(/바꿔|바꾸|변경|수정|정정|줄여|늘려|개만|잔만|조각만|^아니.*(개|잔)|^(?:\d+|한|두|세|네)(개|잔)(으로|로)$/.test(s))return 'set'
    if(/^(네|예|응|그래|좋아요|맞아요|네해주세요|진행해줘)$/.test(s))return 'ask'
    if(/그거|그걸|그것|그메뉴|그걸로|그거로|추천한걸|그대로줘|그걸루/.test(s))return 'accept'
    if(/추천|어떤게|뭐가좋|달달|달콤|달짝|고소|상큼|안단|덜단|다른거|다른걸|덜달|진한거|인기있는/.test(s))return 'recommend'
    return 'add'
}
export function historyOf(context) {
    if(!Array.isArray(context?.history))return []
    return context.history.slice(-6).filter(h=>['user','assistant'].includes(h?.role)&&typeof h.content==='string')
        .map(h=>({role:h.role,content:h.content.slice(0,200)}))
}

// Only current, explicitly named products are eligible for a new line.
function matchMenu(s) {
    const names=MENUS.flatMap(m=>m.aliases.map(a=>({menu:m,name:compact(a)})))
        .sort((a,b)=>b.name.length-a.name.length)
    const found=[]
    let rest=s
    for(const {name,menu} of names){
        if(!name || !rest.includes(name))continue
        if(!found.includes(menu))found.push(menu)
        rest=rest.replaceAll(name,'#')
    }
    return {found,rest}
}

// Correct common Korean speech-recognition confusions only beside an explicitly matched drink.
// Do not guess an unregistered name or substitute products.
export function normalizeOrderSpeech(text) {
    if(typeof text!=='string')return ''
    const original=text.normalize('NFKC')
    const exact=matchMenu(compact(original))
    const spelling=original.replace(/아메리\s*까노/g,'아메리카노')
        .replace(/라\s*테/g,'라떼').replace(/프라\s*뻬/g,'프라페')
        .replace(/크루\s*와상|크로\s*아상/g,'크루아상').replace(/케\s*익/g,'케이크')
    const variant=spelling===original?exact:matchMenu(compact(spelling))
    const useVariant=variant.found.length>exact.found.length&&exact.found.every(menu=>variant.found.includes(menu))
    const base=useVariant?spelling:original
    const {found,rest}=useVariant?variant:exact
    if(!found.length||found.some(menu=>!menu.temps.length))return base
    let normalized=base
    if(/있잖아|있자나/.test(rest))normalized=normalized.replace(/있\s*(?:잖아|자나)(?:요)?/g,' ')
    const wrongUnit=new RegExp(`(${countPattern})\\s*(?:잖아|잔아|잖|장|전)(?=\\s*(?:[,.!?~。]|$|이요|요|주문|주세|주실|부탁|좀|더|만|하고|이랑|랑|과|와|할게|로|으로))`,'g')
    if(new RegExp(countPattern+'(?:잖아|잔아|잖|장|전)').test(rest))normalized=normalized.replace(wrongUnit,'$1 잔')
    const other=rest.replace(/#/g,'').replace(/있잖아|있자나/g,'')
    if(found.length===1&&/^(?:(?:아이스|따뜻한|따뜻하게|뜨거운|핫|라지|보통|기본|좀))*도(?:전|잔)(?:주세요|주문|이요|요|부탁해요|부탁드립니다)?$/.test(other)){
        normalized=normalized.replace(/도\s*(?:전|잔)(?=\s*(?:[,.!?~。]|$|주세요|주문|이요|요|부탁))/g,'두 잔')
    }
    const corrected=matchMenu(compact(normalized)).found
    if(corrected.length!==found.length||!found.every(menu=>corrected.includes(menu)))return base
    return normalized.trim().replace(/\s+/g,' ')
}

const orderWords=/메뉴판에있는|메뉴판에|여기있는|여기서|주문하려고요|주문할겁니다|마실게요|마실래요|먹을게요|먹을래요|시킬게요|시킬래요|시켜주세요|주문해주시겠어요|주문해주실수있나요|주문해주실래요|주문하고싶어요|주문하겠습니다|주문할게요|주문할께요|주문할래요|주문할게|주문할께|주문해줘|주문해요|주문하면|주문해주세요|주실수있을까요|주실수있겠어요|주실수있나요|주실수있어요|주실수있을까|받을수있나요|주시겠습니까|주시면좋겠어요|주시면돼요|주실래요|주실수있죠|주실래|주시겠어요|주시겠죠|주십시오|주십쇼|부탁드리겠습니다|부탁드릴게요|부탁드립니다|부탁드려요|부탁합니다|부탁해요|부탁해|주세요|주세용|주세여|주셔요|해주세요|해주실래요|해주시겠어요|부탁|있잖아요|있잖아|있자나|그러니까|그니까|해서|그리고/g
function recommend(s,decision,context) {
    const available=MENUS.filter(m=>!m.soldOut)
    const requested=available.find(m=>m.id===decision?.suggestion)
    const previous=context.suggestion
    const history=previous?historyOf(context).filter(h=>h.role==='user'&&intent(h.content)==='recommend').map(h=>compact(h.content)).join(' '):''
    const preference=history+' '+s
    const noncoffee=/논커피|커피(?:말고|빼고|없는|아닌|안들어간|안들어가는)/.test(preference)
    const sweet=/달달|달콤|단거/.test(preference)
    const pool=available.filter(m=>{
        const description=m.name+m.description
        if(noncoffee&&m.category==='coffee')return false
        if(/음료|마실거/.test(preference)&&m.category==='bakery')return false
        if(/디저트|베이커리|간식/.test(preference)&&m.category!=='bakery')return false
        if(/딸기/.test(preference)&&!/딸기/.test(description))return false
        if(/초코/.test(preference)&&!/초코/.test(description))return false
        if(/따뜻|뜨거|핫/.test(preference)&&!m.temps.includes('HOT'))return false
        if(/시원|아이스|차갑/.test(preference)&&!m.temps.includes('ICE'))return false
        return !sweet||/달콤|달달|초코|바닐라|딸기/.test(description)
    })
    const choices=pool.filter(m=>m.id!==previous)
    return (choices.includes(requested)?requested:choices[0])||pool[0]
}
export function interpret(text, cart, decision, context={}) {
    cart=mergeItems([],cart)
    context=context||{}
    const normalized=normalizeOrderSpeech(text)
    const s=compact(normalized)
    const {found,rest}=matchMenu(s)
    let action=intent(normalized,found)
    if(action==='set' && found.length===1 && !cart.some(i=>i.id===found[0].id) && /(?:개|잔|조각)만/.test(s) && !/바꿔|변경|수정|정정|줄여|늘려|^아니/.test(s))action='add'
    const last=findMenu(context.suggestion)
    function reply(action,message,lines=cart,suggestion=null) {
        const history=[...historyOf(context),{role:'user',content:text},{role:'assistant',content:message}].slice(-6)
        return {action,message,cart:lines,suggestion,context:{history,suggestion}}
    }
    const ask=message=>reply('ask',message)
    if(action==='clear')return reply(action,'장바구니를 비웠어요.',[])
    if(action==='stop')return reply('stop','음성 주문을 멈췄어요. 담은 메뉴는 그대로예요.')
    if(action==='complete'){
        if(!cart.length)return ask('먼저 메뉴를 골라 주세요.')
        return reply('complete','시연 주문이 접수되었어요. 합계 '+price(cart)+'입니다.')
    }
    const describe=line=>{
        const m=findMenu(line.id)
        return [line.temperature==='HOT'?'따뜻한':line.temperature?'아이스':'',m.name,
            line.size==='Large'?'라지':'',line.shots?line.shots+'샷 추가':'',line.quantity+unit(m)].filter(Boolean).join(' ')
    }
    if(action==='info'&&found.length){
        return reply('info',found.map(m=>m.name+(m.soldOut?'는 품절이에요.':'는 메뉴판에 있고 가격은 '+m.price.toLocaleString('ko-KR')+'원이에요.')).join(' '))
    }
    if(action==='checkout'||action==='info'){
        if(!cart.length)return ask('먼저 메뉴를 골라 주세요.')
        const summary=cart.map(describe).join(', ')+'. 합계 '+price(cart)+'입니다.'
        return reply(action,summary+(action==='checkout'?' 결제하려면 “결제 완료” 또는 “주문 완료”라고 말씀해 주세요.':''))
    }
    if(action==='ask')return ask('추가하거나 변경할 메뉴를 말씀해 주세요.')
    const sold=found.find(m=>m.soldOut)
    if(sold && !['remove','set'].includes(action)){
        const other=MENUS.find(m=>!m.soldOut&&m.category===sold.category)||MENUS.find(m=>!m.soldOut)
        return reply('soldOut',sold.name+'는 품절이에요.'+(other?' 대신 '+other.name+' 어떠세요?':''),cart,other?.id)
    }
    if(action==='recommend'){
        const m=recommend(s,decision,context)
        return m?reply(action,m.name+' 어떠세요? '+m.description,cart,m.id):ask('조건에 맞는 메뉴가 없어요. 다른 맛은 어떠세요?')
    }
    const unknown=()=>reply('unknown','메뉴판에서 찾지 못했어요. 다른 메뉴를 말씀해 주시겠어요?')
    const count=rest.match(qtyPattern)
    if(action==='set'||action==='remove'){
        if(found.length>1 || /케이크|라떼|프라페|아메리카노|에이드|스무디|주스|밀크|마카롱|베이글/.test(rest)&&found.length)return unknown()
        const unnamed=rest.replace(qtyPattern,'').replace(/아니요?|그걸로|그거|수량|으로|바꿔|바꾸|변경|수정|줄여|늘려|빼|삭제|취소|지워|제거|해주세요|주세요|해줘|줘|만|로|을|를|요|총|딱|장바구니에서/g,'')
        if(!found.length&&unnamed&&!/^케이크$/.test(unnamed))return unknown()
        const matches=cart.filter(i=>(found.length?found.some(m=>m.id===i.id):!unnamed||findMenu(i.id).name.includes(unnamed))
            && (!/핫|뜨거|따뜻/.test(s)||i.temperature==='HOT')
            && (!/아이스|아아/.test(s)||i.temperature==='ICE')
            && (!/라지/.test(s)||i.size==='Large'))
        if(matches.length!==1)return ask('변경할 메뉴와 옵션을 하나씩 말씀해 주세요.')
        const line=matches[0]
        if(action==='set'&&!count)return ask('몇 개로 바꿀까요?')
        const n=count?readCount(count[1]):line.quantity
        if(n<1||n>99||/-\d|\d\.\d/.test(text))return ask('수량은 1~99 사이의 정수로 말씀해 주세요.')
        const quantity=action==='remove'?Math.max(0,line.quantity-n):n
        if(findMenu(line.id).soldOut && quantity>line.quantity)return ask('품절 메뉴의 수량을 늘릴 수 없어요.')
        const next=quantity?cart.map(i=>i===line?{...i,quantity}:i):cart.filter(i=>i!==line)
        const m=findMenu(line.id)
        return reply(action,m.name+(quantity?' 수량을 '+quantity+unit(m)+(m.temps.length?'으로':'로')+' 변경했어요.':'를 뺐어요.')+' 합계 '+price(next)+'입니다.',next)
    }

    const accepting=action==='accept'&&!found.length
    if(accepting&&(!last||last.soldOut))return ask('어떤 메뉴로 드릴까요?')
    const named=accepting?[last]:found
    const residue=rest.replace(orderWords,'').replace(new RegExp(countPattern+'(?=개|잔|조각|컵|병|인분|샷|추가|줘|랑|이랑|그리고|하고|과|와|만|$)','g'),'')
        .replace(/그걸로|그거로|그메뉴|그거|그걸|그것|추천한걸|그대로줘|아이스|아이스로|따뜻하게|따뜻한|뜨거운|뜨겁게|시원하게|차갑게|핫|ice|hot|라지|크게|큰걸로|큰거|large|보통|기본|레귤러|샷|추가|개|잔|조각|컵|병|인분|주문|해주시겠어요|부탁드려요|부탁합니다|부탁해요|담아|담고|주세요|주셔요|주실래요|줘|넣어|하고|해서|이랑|랑|그리고|또|같이|더|저기|저는|저도|혹시|일단|저기요|저|음|그냥|좀|그럼|인데요|할게요|할래요|할게|할께요|해주세요|해줘|씩|이요|요|를|을|도|은|는|로|으로|과|와|만|#/g,'')
    if(!named.length||/케이크|라떼|프라페|아메리카노|에이드|스무디|주스|밀크|마카롱|베이글/.test(rest))return unknown()
    if(residue)return reply('unknown',named.map(m=>m.name).join(', ')+'는 메뉴판에 있어요. 주문 수량이나 옵션을 다시 말씀해 주세요.')
    if(/아이스|차갑|ice|아아|얼죽아/.test(s)&&named.length===1&&!named[0].temps.includes('ICE'))return ask('아이스 옵션이 없는 메뉴예요.')
    if(/라지|크게|large/.test(s)&&named.length===1&&named[0].largeExtra==null)return ask('라지 옵션이 없는 메뉴예요.')
    // Explicitly separated products can be handled even while the AI server is unavailable.
    if(named.length>1){
        const parts=normalized.split(/\s*(?:그리고|이랑|하고|랑|,|과(?=\s)|와(?=\s))\s*/).filter(Boolean)
        if(parts.length>1){
            const results=parts.map(part=>interpret(part,[],null,{}))
            if(results.every(result=>result.action==='add')){
                try{
                    const additions=results.flatMap(result=>result.cart)
                    const next=mergeItems(cart,additions)
                    return reply('add',additions.map(describe).join(', ')+' 담았어요. 합계 '+price(next)+'입니다.',next)
                }catch(e){return ask(e.message)}
            }
        }
    }
    const parsed=parseOrder(accepting?last.name+' '+normalized:normalized,named[0])
    let items
    if(named.length===1&&!parsed.error){
        items=[{id:parsed.menu.id,...parsed.options}]
        if(!/[잔개]/.test(rest)&&count&&/하나|둘|셋|넷|조각|\d+$/.test(count[0]))items[0].quantity=readCount(count[1])
    }else{
        items=decision?.items
        if(decision?.action!=='add'||!Array.isArray(items)||!items.length||items.length>8||
            !items.every(i=>named.some(m=>m.id===i.id))||!named.every(m=>items.some(i=>i.id===m.id))||
            (named.length===1&&parsed.error&&!parsed.error.includes('한 번에')))return ask(parsed.error||'메뉴와 수량을 다시 말씀해 주세요.')
    }
    try{
        const additions=items.map(normalizeItem)
        const next=mergeItems(cart,additions)
        return reply('add',additions.map(describe).join(', ')+' 담았어요. 합계 '+price(next)+'입니다.',next)
    }catch(e){return ask(e.message)}
}
