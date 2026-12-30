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
