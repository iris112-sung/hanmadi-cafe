import {test} from 'node:test'
import assert from 'node:assert/strict'
import {interpret,mergeItems,normalizeItem} from '../src/components/menu/order.js'
import {total, MENUS} from '../src/components/menu/menuData.js'

test('기본 주문과 동일 항목 병합',()=>{
 const first=interpret('아이스 아메리카노 두 잔',[],null)
 assert.equal(total(first.cart),6000)
 const next=interpret('아메리카노 한 잔',first.cart,null)
 assert.equal(next.cart[0].quantity,3)
 assert.equal(first.cart[0].quantity,2)
})
test('모델이 보낸 금액은 무시하고 메뉴판으로 합산',()=>{
 const lines=mergeItems([],[{id:1,quantity:2,price:1},{id:8,quantity:1}])
 assert.equal(total(lines),9800)
 assert.equal(lines[0].price,undefined)
})
test('없는 메뉴, 잘못된 수량과 옵션 차단',()=>{
 for(const entry of [{id:0},{id:1,quantity:-1},{id:1,quantity:0.5},{id:8,shots:1},{id:7,size:'Large'},{id:5,temperature:'HOT'}]){
   assert.throws(()=>normalizeItem(entry))
 }
})
test('취소, 금액 문의 및 확인은 주문을 추가하지 않음',()=>{
 const lines=mergeItems([],[{id:1,quantity:2}])
 for(const text of ['네','주문 확인','얼마야?'])assert.deepEqual(interpret(text,lines,null).cart,lines)
 assert.equal(interpret('아메리카노 취소',lines,null).cart.length,0)
})
test('목록의 모든 메뉴는 터치와 음성 가격이 동일',()=>{
 for(const item of MENUS) assert.equal(total([normalizeItem({id:item.id})]),item.price)
})
const cake = mergeItems([], [{id:7, quantity:3}])
const wrong = {action:'add',items:[{id:7,quantity:3}]}

test('결제와 정정은 모델의 추가 제안보다 우선한다',()=>{
    let state={cart:cake}
    for(const [text,qty] of [['이대로 주문할게요',3],['아니 3개만',3],['2개로 바꿔줘',2],['하나 빼줘',1]]){
        state=interpret(text,state.cart,wrong,state.context)
        assert.equal(state.cart[0].quantity,qty)
    }
})
test('등록되지 않은 케이크를 다른 상품으로 대체하지 않는다',()=>{
    for(const text of ['초코 케이크 하나','초코케이크 1개','아메리카노 하나랑 초코 케이크 하나']){
        assert.deepEqual(interpret(text,[],wrong).cart,[])
    }
})
test('추천과 취향을 이어서 한 번만 담는다',()=>{
    const first=interpret('추천해줘',[],{action:'recommend',suggestion:1})
    const sweet=interpret('달달한 거',[],{action:'recommend',suggestion:2},first.context)
    assert.equal(sweet.suggestion,2)
    const add=interpret('그걸로 줘',[],wrong,sweet.context)
    assert.equal(add.cart[0].id,2)
    assert.equal(add.cart[0].quantity,1)
    assert.equal(add.context.history.length,6)
    assert.deepEqual(interpret('그걸로 줘',add.cart,wrong,add.context).cart,add.cart)
})
test('주문 확인은 결제를 안내하고 명시적인 완료 발화는 즉시 접수한다',()=>{
    const review=interpret('주문 확인',cake,wrong)
    assert.equal(review.action,'checkout')
    assert.deepEqual(review.cart,cake)
    assert.match(review.message,/19,500/)
    assert.match(review.message,/결제 완료/)
    assert.doesNotMatch(review.message,/네 또는 아니요/)
    for(const text of ['결제 완료','결재완료','주문 완료','결제해줘','결재해달라고','이대로 결제해 주세요','주문 확정','결제가 완료','주문을 완료해줘']){
        const completed=interpret(text,cake,wrong)
        assert.equal(completed.action,'complete',text)
        assert.deepEqual(completed.cart,cake,text)
        assert.notEqual(interpret(text,[],wrong).action,'complete',text)
    }
    assert.notEqual(interpret('네',cake,null,review.context).action,'complete')
    assert.notEqual(interpret('결제하지 마',cake,null,review.context).action,'complete')
})

test('음성 중지 및 취소 발화는 현재 주문을 보존한다',()=>{
    for(const text of ['그만','그만할게요','잠깐만','취소','음성 인식 취소해줘','아니요','아메리카노 잠깐만요','아메리카노 그만']){
        const result=interpret(text,cake,wrong)
        assert.equal(result.action,'stop',text)
        assert.deepEqual(result.cart,cake,text)
    }
    assert.equal(interpret('생딸기 케이크 취소',cake,null).cart.length,0)
})
test('복합 주문을 모델 연결 없이 처리하고 결제 요청은 수량을 유지한다',()=>{
    const result=interpret('아이스 아메리카노 두 잔과 버터 크루아상 한 개 주세요',[],null)
    assert.equal(result.action,'add')
    assert.equal(result.cart.length,2)
    assert.equal(total(result.cart),9800)
    assert.deepEqual(interpret('3개만 결제해줘',result.cart,wrong).cart,result.cart)
})

test('추천 시 이전 음료 조건을 유지하고 등록된 메뉴만 선택한다',()=>{
    const first=interpret('커피가 안 들어가는 딸기 음료 추천해줘',[],null)
    assert.equal(first.suggestion,5)
    const sweet=interpret('달달한 거',[],{action:'recommend',suggestion:2},first.context)
    assert.equal(sweet.suggestion,5)
    assert.equal(interpret('그걸로 줘',[],null,sweet.context).cart[0].id,5)
})

test('아메리카노 주문의 실제 음성 인식 오류와 여러 주문 말투를 두 잔으로 처리한다',()=>{
    for(const text of ['아메리카노 두잔','아메리카노 2잔','아메리카노 도전','아메리카노 두잖아','아메리카노 있잖아 아메리카노 두잖아','아메리카노 두 장','아메리까노 두 잔','아메리카노 두 잔 주문할게요','아메리카노 두잔 부탁드립니다','아메리카노 두 잔 주실 수 있나요','아메리카노 두잔 좀 주세요','아메리카노 두잔 주문하면','아메리카노 두 잔 주십시오','아메리카노 두 잔 주세용','아메리카노 두 잔 부탁해','아메리카노 두 컵','메뉴판에 있는 아메리카노 두 잔 주세요']){
        const result=interpret(text,[],wrong)
        assert.equal(result.action,'add',text+' '+result.message)
        assert.equal(result.cart.length,1,text)
        assert.equal(result.cart[0].id,1,text)
        assert.equal(result.cart[0].quantity,2,text)
        assert.equal(total(result.cart),6000,text)
    }
})

test('메뉴판 전체 상품과 다른 외래어 표기를 주문할 수 있지만 미등록 메뉴는 대체하지 않는다',()=>{
    for(const menu of MENUS){
        const text=menu.name+(menu.temps.length?' 두 잔 ':' 두 개 ')+'주문할게요'
        const result=interpret(text,[],null)
        assert.equal(result.action,'add',text+' '+result.message)
        assert.equal(result.cart[0].id,menu.id,text)
        assert.equal(result.cart[0].quantity,2,text)
    }
    assert.equal(interpret('카페 라테 두 잔',[],null).cart[0].id,3)
    assert.equal(interpret('생딸기 케익 두 개',[],null).cart[0].id,7)
    for(const text of ['초코 케익 하나','초코 아메리카노 도전','아메리카노 두 잔 그리고 초코 케이크 하나','아메리카노와 망고 스무디 한 잔']){
        const result=interpret(text,[],wrong)
        assert.equal(result.cart.length,0,text)
    }
    const present=interpret('아메리카노 있어요?',[],null)
    assert.equal(present.action,'info')
    assert.match(present.message,/메뉴판에 있고/)
    assert.equal(interpret('아메리카노 민트향',[],null).cart.length,0)
    assert.match(interpret('아메리카노 민트향',[],null).message,/아메리카노는 메뉴판에 있어요/)
})
