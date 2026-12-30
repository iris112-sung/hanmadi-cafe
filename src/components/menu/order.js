import { MENUS, defaults, lineKey, total, parseOrder } from './menuData.js'

export function normalizeItem(raw) {
    const menu = MENUS.find(m => m.id === raw?.id)
    if (!menu) throw Error('메뉴판에 있는 이름으로 다시 말씀해 주세요.')
    const item = { ...defaults(menu), id:menu.id }
    const { temperature, shots=0, quantity=1, size='Regular' } = raw
    if (temperature && !menu.temps.includes(temperature)) throw Error(menu.name+'의 온도 옵션을 확인해 주세요.')
    if (!Number.isInteger(quantity) || quantity<1 || quantity>99) throw Error('수량은 1~99개로 말씀해 주세요.')
    if (![0,1,2].includes(shots) || (shots && menu.category!=='coffee')) throw Error('커피에만 두 샷까지 추가할 수 있어요.')
    if (!['Regular','Large'].includes(size) || (size==='Large' && !menu.temps.length)) throw Error('크기를 다시 확인해 주세요.')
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

export function interpret(text, cart, decision) {
    cart=mergeItems([],cart)
    const unchanged = message => ({cart,message})
    if (/^((장바구니|주문)(를|을)?|모두|전체|전부)?(전부|모두|전체)?(비워줘|취소|지워줘|삭제)(주세요|해줘|해 주세요)?[.!?]*$/.test(text.replace(/\s/g,''))) {
        return {cart:[],message:'장바구니를 비웠어요.'}
    }
    if (/얼마|가격|합계|총액/.test(text) && !/추가|담아|주세요/.test(text)) {
        return unchanged('현재 합계는 '+total(cart).toLocaleString('ko-KR')+'원이에요.')
    }
    if (/^(네|아니요?|확인|결제|주문 확인|결제해\s*줘)[.!? ]*$/.test(text)) {
        return unchanged(cart.length ? '아래 주문 확인 버튼을 눌러 주세요.' : '먼저 메뉴를 골라 주세요.')
    }
    if (/추천|어떤 게|뭐가 좋아/.test(text)) {
        const menu=MENUS.find(m=>m.id===decision?.suggestion)
        return {...unchanged(menu ? menu.name+' 어때요? '+menu.description : '원하는 맛을 말씀해 주세요.'),suggestion:menu?.id||null}
    }
    if (/취소|삭제|빼\s*줘|지워|빼주세요/.test(text)) {
        const matches = cart.filter(line => MENUS.find(m=>m.id===line.id).aliases.some(a=>text.replaceAll(' ','').includes(a.replaceAll(' ',''))))
        if(matches.length!==1)return unchanged('장바구니에서 뺄 메뉴를 하나씩 선택해 주세요.')
        return {cart:cart.filter(line=>line!==matches[0]),message:'해당 메뉴를 뺐어요.'}
    }
    if(decision?.action==='ask')return unchanged('메뉴 이름과 수량을 한 번 더 말씀해 주세요.')
    const parsed=parseOrder(text)
    if(!parsed.error && /추천|얼마|주문 내역|알려|있어요|있나요|말고|없어요|얼마예요|취소|안 담/.test(text))return unchanged('담을 메뉴를 다시 확인해 주세요.')
    if(decision==null && parsed.error)return unchanged(parsed.error)
    const lines=decision?.items
    if(decision && (decision.action!=='add'||!Array.isArray(lines)||!lines.length||lines.length>6))
        return unchanged('메뉴 이름과 수량을 확인해 주세요.')
    const additions=(!parsed.error && (!decision || (lines.length===1 && lines[0].id===parsed.menu.id)))
        ? [{id:parsed.menu.id,...parsed.options}] : lines
    const result=mergeItems(cart,additions)
    const names=additions.map(a=>MENUS.find(m=>m.id===a.id).name+' '+(a.quantity||1)+(a.id>=7?'개':'잔')).join(', ')
    return {cart:result,message:names+' 담았어요. 합계는 '+total(result).toLocaleString('ko-KR')+'원이에요.'}
}
