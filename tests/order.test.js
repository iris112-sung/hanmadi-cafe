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
test('주문 내역을 읽은 뒤 확인한 경우에만 완료한다',()=>{
    const ask=interpret('결제해줘',cake,wrong)
    assert.equal(ask.action,'checkout')
    assert.deepEqual(ask.cart,cake)
    assert.match(ask.message,/19,500/)
    assert.equal(interpret('네',cake,null,ask.context).action,'complete')
    assert.notEqual(interpret('네',cake,null).action,'complete')
    const cancel=interpret('아니요',cake,null,ask.context)
    assert.deepEqual(cancel.cart,cake)
    assert.notEqual(interpret('네',cake,null,cancel.context).action,'complete')
    assert.notEqual(interpret('네',[],null,ask.context).action,'complete')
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
