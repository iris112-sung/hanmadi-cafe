import { getCache } from '@vercel/functions'
import { createHmac } from 'node:crypto'
import { allowedHost } from '../shared/relay.js'
import { createOwnerSession, verifyOwnerCode, verifyOwnerSession, sessionSeconds } from '../shared/ownerAuth.js'

const cookieName = '__Host-hanmadi-owner'
const fail = (res, status, error) => res.status(status).json({error})
const cookie = (token, age) => `${cookieName}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    const secret = process.env.CAFE_RELAY_KEY
    if (!secret) return fail(res, 503, '매장 관리 연결을 준비 중이에요.')
    const op = req.query.op
    if (req.headers['sec-fetch-site'] === 'cross-site') return fail(res, 403, '같은 사이트에서만 이용할 수 있어요.')
    if (req.method === 'POST' && (req.headers.origin !== 'https://' + req.headers.host || req.headers['x-owner'] !== '1')) {
        return fail(res, 403, '같은 사이트에서만 이용할 수 있어요.')
    }
    if (op === 'login' && req.method === 'POST') {
        if (!verifyOwnerCode(secret, req.body?.code)) return fail(res, 401, '로그인 코드가 올바르지 않거나 만료됐어요.')
        res.setHeader('Set-Cookie', cookie(createOwnerSession(secret), sessionSeconds))
        return res.status(200).json({signedIn: true})
    }
    if (op === 'logout' && req.method === 'POST') {
        res.setHeader('Set-Cookie', cookie('', 0))
        return res.status(200).json({signedIn: false})
    }
    const token = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(cookieName + '='))?.slice(cookieName.length + 1)
    if (!verifyOwnerSession(secret, token)) return fail(res, 401, '사장님 로그인 코드로 접속해 주세요.')
    if (!['data', 'read', 'draft', 'save', 'dismiss'].includes(op) || req.method !== (op === 'data' ? 'GET' : 'POST')) {
        return fail(res, 404, '지원하지 않는 요청이에요.')
    }
    const file = op === 'read'
    if (file && !['png','jpg','xlsx'].includes(req.query.type)) return fail(res, 400, 'JPG, PNG, XLSX 파일을 선택하세요.')
    const body = op === 'data' ? undefined : file ? req.body : JSON.stringify(req.body)
    if (body && (typeof body !== 'string' && !Buffer.isBuffer(body) || body.length > (file ? 4000000 : 150000))) {
        return fail(res, 413, '파일 또는 입력 내용이 너무 커요.')
    }
    const cache = getCache()
    const host = await cache.get('cafe-host')
    if (!host || !allowedHost.test(host)) return fail(res, 503, '매장 PC 중계기에 연결되지 않았어요.')
    const relayOp = 'owner-' + op + (file ? '-' + req.query.type : '')
    const stamp = Date.now()
    const signature = createHmac('sha256', secret).update(relayOp + '|' + stamp + '|').update(body || '').digest('hex')
    try {
        const response = await fetch('https://' + host + '/kiosk/' + relayOp, {
            method: req.method, redirect: 'error', body,
            headers: {'Content-Type': file ? 'application/octet-stream' : 'application/json', 'X-Hanmadi-Time': String(stamp), 'X-Hanmadi-Auth': signature},
            signal: AbortSignal.timeout(op === 'draft' ? 85000 : 29000)
        })
        const data = await response.json()
        return res.status(response.status).json(data)
    } catch {
        return fail(res, 503, '매장 PC 응답을 받지 못했어요. 잠시 후 다시 시도해 주세요.')
    }
}
