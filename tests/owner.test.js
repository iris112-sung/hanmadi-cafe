import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ownerCode,verifyOwnerCode,createOwnerSession,verifyOwnerSession,sessionSeconds} from '../shared/ownerAuth.js'
import ownerHandler from '../api/owner.js'

const secret='owner-test-only-secret'
process.env.CAFE_RELAY_KEY=secret

function request(op, method='GET', body={}, headers={}){
    const req={query:{op},method,body,headers:{host:'example.test',...(method==='POST'?{origin:'https://example.test','x-owner':'1'}:{}),...headers}}
    const res={statusCode:200,headers:{},setHeader(key,value){this.headers[key]=value},status(code){this.statusCode=code;return this},json(data){this.data=data;return this}}
    return ownerHandler(req,res).then(()=>res)
}

test('로컬에서 발급한 코드는 갱신되고 이전 시간대까지 사용할 수 있다',()=>{
    const now=Date.now()
    const code=ownerCode(secret,now)
    assert.equal(code.length,12)
    assert.ok(verifyOwnerCode(secret,code,now+10*60000))
    assert.ok(!verifyOwnerCode(secret,code,now+20*60000))
    assert.ok(!verifyOwnerCode('different-key',code,now))
})

test('관리자 세션은 변조되거나 만료되면 무효다',()=>{
    const now=Date.now(), token=createOwnerSession(secret,now)
    assert.ok(verifyOwnerSession(secret,token,now))
    assert.ok(!verifyOwnerSession(secret,token.slice(0,-1)+(token.endsWith('a')?'b':'a'),now))
    assert.ok(!verifyOwnerSession(secret,token,now+sessionSeconds*1000))
})

test('온라인 관리 API는 로그인 없이 데이터 열람이나 메뉴 수정이 불가능하다',async()=>{
    assert.equal((await request('data')).statusCode,401)
    assert.equal((await request('save','POST',{menus:[]})).statusCode,401)
    assert.equal((await request('login','POST',{code:'wrong'})).statusCode,401)
    assert.equal((await request('login','POST',{code:ownerCode(secret)},{origin:'https://other.test'})).statusCode,403)
    const login=await request('login','POST',{code:ownerCode(secret)})
    assert.equal(login.statusCode,200)
    assert.match(login.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Strict/)
    const session=login.headers['Set-Cookie'].split(';')[0]
    assert.equal((await request('invalid','GET',{}, {cookie:session})).statusCode,404)
    const logout=await request('logout','POST',{}, {cookie:session})
    assert.match(logout.headers['Set-Cookie'],/Max-Age=0/)
})
