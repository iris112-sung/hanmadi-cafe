import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { copyFile, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = process.env.CAFE_MODELS || resolve(dirname(fileURLToPath(import.meta.url)), '../../../work')
const original = join(root, 'tts')
const target = join(root, 'tts-int8')
const repository = 'askurios8/supertonic-3-int8'
const revision = '95618f5d61cef4923c3b802a332fd603723718f7'
const files = {
    'text_encoder.onnx': '998c7a1445f3ef123f6516acd0fbaf9e9a73287f397612786db4cf4aeb1cb462',
    'vector_estimator.onnx': '073575704bf0b6ca0714eb6509029f324b794d5bd6dbdb27dccbbc5939abc167',
    'vocoder.onnx': 'ab337d1a10ed54c24cb42e0ea9be3733603149517fa0a8f54d07ef816cb766df',
}
const durationHash = 'c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db'

async function sha256(file) {
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(file)) hash.update(chunk)
    return hash.digest('hex')
}

async function download(name, expected) {
    const dest = join(target, 'onnx', name)
    if (await sha256(dest).catch(() => '') === expected) return
    const temporary = dest + '.part'
    const url = `https://huggingface.co/${repository}/resolve/${revision}/variants/mixed-fast/onnx/${name}`
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(180000) })
        if (!response.ok || !response.body) throw Error(`Download failed: ${name} (${response.status})`)
        await pipeline(Readable.fromWeb(response.body), createWriteStream(temporary))
        if (await sha256(temporary) !== expected) throw Error(`Checksum mismatch: ${name}`)
        await rename(temporary, dest)
        console.log(`Verified ${name}`)
    } finally {
        await rm(temporary, { force: true })
    }
}

await mkdir(join(target, 'onnx'), { recursive: true })
await mkdir(join(target, 'voice_styles'), { recursive: true })
if (await sha256(join(original, 'onnx', 'duration_predictor.onnx')) !== durationHash) {
    throw Error('The installed Supertonic 3 duration model differs from the expected version.')
}
const supporting = ['config.json', 'LICENSE', 'onnx/duration_predictor.onnx', 'onnx/tts.json', 'onnx/unicode_indexer.json',
    ...['F1','F2','F3','F4','F5','M1','M2','M3','M4','M5'].map(voice => `voice_styles/${voice}.json`)]
await Promise.all(supporting.map(name => copyFile(join(original, name), join(target, name))))
await Promise.all(Object.entries(files).map(([name, hash]) => download(name, hash)))
await writeFile(join(target, 'manifest.json'), JSON.stringify({ repository, revision, variant:'mixed-fast', files, original:'Supertone/supertonic-3' }, null, 2))
console.log(`Prepared compact model: ${target}`)
