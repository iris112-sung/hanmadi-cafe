import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { Buffer } from 'node:buffer'

const windowMs = 10 * 60 * 1000
export const sessionSeconds = 8 * 60 * 60
const mac = (secret, value) => createHmac('sha256', secret).update(value).digest('base64url')

function equal(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false
    const left = Buffer.from(a), right = Buffer.from(b)
    return left.length === right.length && timingSafeEqual(left, right)
}

export function ownerCode(secret, now = Date.now()) {
    return mac(secret, 'owner-code|' + Math.floor(now / windowMs)).slice(0, 12)
}

export function verifyOwnerCode(secret, code, now = Date.now()) {
    return equal(code, ownerCode(secret, now)) || equal(code, ownerCode(secret, now - windowMs))
}

export function createOwnerSession(secret, now = Date.now()) {
    const expiry = now + sessionSeconds * 1000
    const nonce = randomBytes(16).toString('base64url')
    const token = `${expiry}.${nonce}`
    return `${token}.${mac(secret, 'owner-session|' + token)}`
}

export function verifyOwnerSession(secret, token, now = Date.now()) {
    if (typeof token !== 'string' || !/^\d{13}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/.test(token)) return false
    const [expiry, nonce, signature] = token.split('.')
    if (Number(expiry) <= now || Number(expiry) > now + sessionSeconds * 1000) return false
    return equal(signature, mac(secret, `owner-session|${expiry}.${nonce}`))
}
