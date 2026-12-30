import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {interpret} from '../src/components/menu/order.js'
import {MENUS,total,unitPrice} from '../src/components/menu/menuData.js'

process.env.CAFE_DATA=mkdtempSync(join(tmpdir(),'cafe-test-'))
const {validate,snapshot,saveCatalog,loadCatalog,recordMiss,misses,dismiss}=await import('../pc/catalog.js')
test.after(()=>rmSync(process.env.CAFE_DATA,{recursive:true,force:true}))

const drink={name:'유자차',price:4100,category:'noncoffee',temps:['ICE','HOT'],
    aliases:['유자티'],allergens:'없음',verified:true,largeExtra:1200,shotExtra:350}
test('등록 전 가격, 알레르기, 확인, 별칭을 검증한다',()=>{
    for(const bad of [{price:null},{price:-1},{allergens:''},{verified:false},{aliases:['아아']}]){
        assert.throws(()=>validate([{...drink,...bad},{...MENUS[0],verified:true}],MENUS))
    }
})
test('저장 후 다시 읽은 가격과 음성, 터치 주문 금액이 같다',()=>{
    const before=snapshot()
    saveCatalog({revision:before.revision,menus:[drink,{...MENUS[0],verified:true}]})
    assert.throws(()=>saveCatalog(before))
    loadCatalog()
    const result=interpret('아이스 유자티 라지 샷 두 개 추가 두 잔 주세요',[],null)
    assert.equal(result.cart.length,1,result.message)
    assert.equal(result.cart[0].quantity,2)
    assert.equal(total(result.cart),12000)
    assert.equal(unitPrice(MENUS[0],{size:'Large',shots:2}),6000)
    assert.equal(interpret('생딸기 케이크',[],null).cart.length,0)
    saveCatalog({revision:snapshot().revision,menus:MENUS.map((m,i)=>({...m,verified:true,soldOut:i===0}))})
    const sold=interpret('유자티 하나 줘',[],null)
    assert.equal(sold.action,'soldOut')
    assert.equal(sold.cart.length,0)
    assert.equal(interpret('그걸로 줘',[],null,sold.context).cart[0].id,1)
})
test('인식 실패 표현을 집계하고 삭제한다',()=>{
    recordMiss('유자 한 잔')
    recordMiss('유자 한 잔')
    assert.equal(misses()[0].count,2)
    dismiss('유자 한 잔')
    assert.deepEqual(misses(),[])
})
