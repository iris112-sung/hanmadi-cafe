import {useEffect, useRef, useState} from 'react'
import {MENUS, total, revision} from '../menu/menuData'
import {interpret, intent} from '../menu/order'
import {speakWithCaptions} from './koreanSpeech'

async function call(op, data, signal, timeout=49000) {
    const audio=op==='listen'
    const r=await fetch('/api/voice?op='+op,{
        method:'POST', headers:{'Content-Type':audio?'application/octet-stream':'application/json'},
        body:audio?data:JSON.stringify(data),signal:AbortSignal.any([signal,AbortSignal.timeout(timeout)])
    })
    if(!r.ok)throw Error('매장 PC에 연결할 수 없어요. 직접 입력하거나 터치로 주문해 주세요.')
    return op==='speak'?r.arrayBuffer():r.json()
}

function pauseCapture(mic){
    if(!mic)return
    mic.onFrame=null
    mic.stream?.getAudioTracks().forEach(track=>{track.enabled=false})
}

function closeCapture(mic){
    if(!mic)return
    pauseCapture(mic)
    mic.stream?.getTracks().forEach(track=>track.stop())
    mic.source?.disconnect()
    mic.node?.disconnect()
    mic.gain?.disconnect()
    if(mic.ctx.state!=='closed')mic.ctx.close().catch(()=>{})
}

function refreshStatus(server,signal){
    if(server.checking||Date.now()-server.checked<15000)return
    server.checking=true
    fetch('/api/voice?op=status',{signal:AbortSignal.any([signal,AbortSignal.timeout(3500)])})
        .then(async response=>{if(!signal.aborted)server.ready=response.ok&&(await response.json()).ready===true})
        .catch(()=>{if(!signal.aborted)server.ready=false})
        .finally(()=>{server.checked=Date.now();server.checking=false})
}

const busyPhases=['transcribing','analyzing']

export function useAiVoiceOrder({cart,onCartChange,onComplete,onRecommend}) {
    const [phase,setPhase]=useState('idle')
    const [speechStatus,status]=useState('')
    const [transcript,heard]=useState('')
    const [level,setLevel]=useState(0)
    const phaseRef=useRef('idle')
    const job=useRef(null)
    const capture=useRef(null)
    const playback=useRef(null)
    const context=useRef({})
    const latest=useRef(cart)
    const server=useRef({ready:null,checked:0,checking:false})
    const health=useRef(null)
    const completionAudio=useRef(null)

    useEffect(()=>{
        if(latest.current!==cart){
            context.current={}
            job.current?.abort()
            job.current=null
            closeCapture(capture.current)
            capture.current=null
            if(phaseRef.current!=='idle'){
                phaseRef.current='retry'
                queueMicrotask(()=>{
                    if(phaseRef.current==='retry'){
                        setPhase('retry')
                        status('장바구니가 변경됐어요. 다시 말하거나 직접 입력해 주세요.')
                        setLevel(0)
                    }
                })
            }
        }
        latest.current=cart
    },[cart])

    useEffect(()=>{
        const ctrl=health.current=new AbortController()
        refreshStatus(server.current,ctrl.signal)
        return ()=>{
            ctrl.abort()
            job.current?.abort()
            completionAudio.current?.abort()
            closeCapture(capture.current)
            capture.current=null
            if(playback.current?.state!=='closed')playback.current?.close().catch(()=>{})
        }
    },[])

    function changePhase(value){phaseRef.current=value;setPhase(value)}
    function nextJob(){
        job.current?.abort()
        const ctrl=job.current=new AbortController()
        return ctrl
    }
    function releaseCapture(){
        closeCapture(capture.current)
        capture.current=null
        setLevel(0)
    }
    function stopListening(){
        job.current?.abort()
        job.current=null
        completionAudio.current?.abort()
        releaseCapture()
        if(playback.current?.state!=='closed')playback.current?.close().catch(()=>{})
        playback.current=null
        context.current={}
        changePhase('idle');status('');heard('')
    }
    function pauseListening(message='말하기를 멈췄어요. 담은 메뉴는 그대로예요.'){
        job.current?.abort()
        job.current=null
        releaseCapture()
        heard('')
        changePhase('paused');status(message)
    }
    function finishSpeaking(){
        if(phaseRef.current==='listening')job.current?.finish?.(true)
    }

    function getPlayback(){
        const active=capture.current?.ctx
        if(active&&active.state!=='closed')return active
        if(playback.current?.state==='running')return playback.current
        if(!window.AudioContext)return null
        try{
            if(!playback.current||playback.current.state==='closed')playback.current=new AudioContext()
            playback.current.resume().catch(()=>{})
            return playback.current
        }catch{return null}
    }

    async function openCapture(ctrl){
        const existing=capture.current
        if(existing?.ready&&existing.ctx.state!=='closed'&&existing.stream.getAudioTracks().some(track=>track.readyState==='live')){
            if(existing.ctx.state==='suspended')await existing.ctx.resume()
            return existing
        }
        closeCapture(existing)
        if(!navigator.mediaDevices?.getUserMedia||!window.AudioContext)throw Error('마이크를 사용할 수 없어요.')
        const ctx=new AudioContext({sampleRate:16000})
        const mic=capture.current={ctx,ready:false}
        try{
            const access=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}}).then(stream=>{
                if(ctrl.signal.aborted||capture.current!==mic){
                    stream.getTracks().forEach(track=>track.stop())
                    throw Error('마이크 연결 취소')
                }
                mic.stream=stream
            })
            // Some browsers take a long time to initialize an audio worklet.
            // Open the microphone in parallel and fall back to a standard Web Audio capture node.
            const workletReady=ctx.audioWorklet?Promise.race([
                ctx.audioWorklet.addModule('/capture.js').then(()=>true).catch(()=>false),
                new Promise(resolve=>setTimeout(()=>resolve(false),450))
            ]):Promise.resolve(false)
            const [, , useWorklet]=await Promise.all([access,ctx.resume(),workletReady])
            ctrl.signal.throwIfAborted()
            if(useWorklet&&typeof AudioWorkletNode==='function'){
                try{mic.node=new AudioWorkletNode(ctx,'capture')}catch{/* 구형 브라우저 호환 캡처 사용 */}
            }
            if(mic.node){
                mic.node.port.onmessage=({data})=>mic.onFrame?.(data)
                mic.reset=()=>mic.node.port.postMessage('reset')
            }else{
                mic.node=ctx.createScriptProcessor(1024,1,1)
                let samples=new Int16Array(800),index=0
                mic.reset=()=>{samples=new Int16Array(800);index=0}
                mic.node.onaudioprocess=event=>{
                    if(!mic.onFrame)return
                    for(const sample of event.inputBuffer.getChannelData(0)){
                        samples[index++]=Math.round(Math.min(1,Math.max(-1,sample))*32767)
                        if(index===samples.length){
                            mic.onFrame(samples)
                            samples=new Int16Array(800);index=0
                        }
                    }
                }
            }
            mic.source=ctx.createMediaStreamSource(mic.stream)
            mic.gain=ctx.createGain()
            mic.gain.gain.value=0
            mic.source.connect(mic.node)
            mic.node.connect(mic.gain)
            mic.gain.connect(ctx.destination)
            mic.ready=true
            return mic
        }catch(error){
            if(capture.current===mic){capture.current=null;closeCapture(mic)}
            throw error
        }
    }

    async function guide(ctrl,message,spoken=message){
        if(ctrl.signal.aborted)return
        status(message);changePhase('preparing')
        pauseCapture(capture.current)
        const audio=getPlayback()
        const browserSpeech=Boolean(window.speechSynthesis&&window.SpeechSynthesisUtterance)
        try{
            if(!audio||audio.state!=='running')throw Error()
            const wave=await call('speak',{text:spoken,voice:'F2',speed:1.04},ctrl.signal,browserSpeech?2000:8000)
            ctrl.signal.throwIfAborted()
            const src=audio.createBufferSource()
            src.buffer=await audio.decodeAudioData(wave)
            ctrl.signal.throwIfAborted()
            src.connect(audio.destination)
            changePhase('speaking')
            const stop=()=>{try{src.stop()}catch{/* 이미 재생 종료 */}}
            try{
                await new Promise(resolve=>{
                    let timer
                    const finish=()=>{
                        clearTimeout(timer)
                        ctrl.signal.removeEventListener('abort',cancel)
                        resolve()
                    }
                    const cancel=()=>{stop();finish()}
                    src.onended=finish
                    ctrl.signal.addEventListener('abort',cancel,{once:true})
                    timer=setTimeout(cancel,Math.min(22000,(src.buffer.duration+1)*1000))
                    src.start()
                })
            }finally{src.disconnect()}
        }catch{
            if(!ctrl.signal.aborted){
                try{
                    await speakWithCaptions({message:spoken,signal:AbortSignal.any([ctrl.signal,AbortSignal.timeout(15000)]),onCaption:()=>changePhase('speaking')})
                }catch{ /* 안내는 화면에 계속 표시합니다. */ }
            }
        }
        if(!ctrl.signal.aborted)changePhase('retry')
    }

    function sayCompletion(){
        const ctrl=completionAudio.current=new AbortController()
        void speakWithCaptions({message:'시연 주문이 접수되었어요.',signal:AbortSignal.any([ctrl.signal,AbortSignal.timeout(6000)]),onCaption:()=>{}}).catch(()=>{})
    }

    async function submit(t,spokenInput=false,source=null){
        if(!t.trim()||source&&(source.signal.aborted||job.current!==source)||!source&&busyPhases.includes(phaseRef.current))return
        const ctrl=nextJob()
        pauseCapture(capture.current)
        setLevel(0)
        const text=t.trim().slice(0,200)
        heard(text);changePhase('analyzing');status('주문 내용을 확인하고 있어요.')
        const previous=latest.current
        getPlayback()
        try{
            let result
            if(intent(text)==='stop')result=interpret(text,previous,null,context.current)
            else{
                try{
                    result=await call('order',{text,cart:previous,context:context.current,revision},ctrl.signal)
                    if(typeof result.action!=='string'||!result.context||!Array.isArray(result.cart))throw Error('주문 서버를 갱신 중이에요.')
                    if(intent(text)==='complete'&&result.action==='checkout')result=interpret(text,previous,null,context.current)
                }catch{
                    if(ctrl.signal.aborted)return
                    result=interpret(text,previous,null,context.current)
                    result.message+=' (기본 메뉴 인식)'
                }
            }
            if(ctrl.signal.aborted)return
            if(result.action==='complete'&&previous.length){
                stopListening()
                if(onComplete(previous))sayCompletion()
                return
            }
            context.current=result.context||{}
            if(result.action==='stop'){
                pauseListening(result.message)
                return
            }
            if(result.suggestion)onRecommend?.({menuIds:[result.suggestion],keywords:[],source:'ai'})
            latest.current=result.cart
            onCartChange(result.cart)
            const spoken=result.action==='checkout'?'합계 '+total(result.cart).toLocaleString('ko-KR')+'원입니다. 결제 완료 또는 주문 완료라고 말씀해 주세요.':result.message
            await guide(ctrl,result.message,spoken)
            if(spokenInput&&!ctrl.signal.aborted&&result.action!=='catalogChanged')void startListening(true)
        }catch(error){
            if(!ctrl.signal.aborted){status(error.message);changePhase('retry')}
        }
    }

    function listenInBrowser(ctrl,keepMessage){
        const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
        if(!Recognition)return false
        const recognition=new Recognition()
        recognition.lang='ko-KR'
        recognition.interimResults=true
        recognition.maxAlternatives=1
        let received=false
        recognition.onstart=()=>{
            if(ctrl.signal.aborted)return
            changePhase('listening')
            if(!keepMessage)status('지금 말씀해 주세요. 말하기를 끝내거나 취소할 수 있어요.')
        }
        recognition.onsoundstart=()=>{if(!ctrl.signal.aborted)setLevel(.65)}
        recognition.onsoundend=()=>{if(!ctrl.signal.aborted)setLevel(0)}
        recognition.onresult=event=>{
            if(ctrl.signal.aborted||received)return
            const results=Array.from(event.results)
            const text=results.map(result=>result[0]?.transcript||'').join(' ').trim()
            heard(text)
            if(text&&results.every(result=>result.isFinal!==false)){
                received=true
                void submit(text,true,ctrl)
            }
        }
        recognition.onerror=()=>{
            if(ctrl.signal.aborted)return
            setLevel(0);status('음성을 인식하지 못했어요. 다시 시도하거나 직접 입력해 주세요.');changePhase('retry')
        }
        recognition.onend=()=>{
            if(!ctrl.signal.aborted&&!received){setLevel(0);changePhase('retry')}
        }
        ctrl.signal.addEventListener('abort',()=>{try{recognition.abort()}catch{/* 이미 종료됨 */}},{once:true})
        ctrl.finish=()=>{
            changePhase('transcribing');status('말씀하신 내용을 글로 바꾸고 있어요.')
            try{recognition.stop()}catch{changePhase('retry')}
        }
        try{recognition.start();return true}catch{return false}
    }

    async function startListening(keepMessage=false,preferBrowser=false){
        const ctrl=nextJob(),{signal}=ctrl
        setLevel(0);heard('');changePhase('starting')
        if(!keepMessage)status('마이크를 연결하고 있어요. 연결되면 바로 말씀해 주세요.')
        if(health.current&&!health.current.signal.aborted)refreshStatus(server.current,health.current.signal)
        if(preferBrowser||server.current.ready===false){
            releaseCapture()
            if(listenInBrowser(ctrl,keepMessage))return
        }
        const timer=setTimeout(()=>{
            if(!signal.aborted){
                ctrl.abort();releaseCapture();changePhase('retry');status('마이크를 열지 못했어요. 권한을 확인하거나 직접 입력해 주세요.')
            }
        },12000)
        signal.addEventListener('abort',()=>clearTimeout(timer),{once:true})
        try{
            const mic=await openCapture(ctrl)
            clearTimeout(timer)
            if(signal.aborted)return
            const frames=[]
            let spoken=0,quiet=0,first=-1,last=-1,done=false
            ctrl.signal.addEventListener('abort',()=>pauseCapture(mic),{once:true})
            ctrl.finish=async(manual=false)=>{
                if(done||signal.aborted)return
                done=true;pauseCapture(mic);setLevel(0)
                if((!manual&&spoken<3)||frames.length<3){
                    changePhase('retry');status('목소리가 작아요. 다시 말씀해 주세요.');return
                }
                changePhase('transcribing');status('말씀하신 내용을 글로 바꾸고 있어요.')
                const from=first<0?0:Math.max(0,first-5)
                const to=manual||last<0?frames.length:Math.min(frames.length,last+6)
                try{
                    const {text}=await call('listen',new Blob(frames.slice(from,to)),signal)
                    if(signal.aborted)return
                    if(!text?.trim())throw Error()
                    server.current.ready=true
                    await submit(text,true,ctrl)
                }catch{
                    if(!signal.aborted){
                        server.current.ready=false
                        status('음성을 확인하지 못했어요. 다시 말하거나 직접 입력해 주세요.')
                        changePhase('retry')
                    }
                }
            }
            mic.onFrame=data=>{
                if(done||signal.aborted)return
                let peak=0
                for(const sample of data)peak=Math.max(peak,Math.abs(sample))
                frames.push(data)
                if(peak>850){
                    if(first<0)first=frames.length-1
                    last=frames.length-1;spoken++;quiet=0
                }else quiet++
                if(frames.length%2===0)setLevel(Math.min(1,peak/7000))
                if((spoken>=3&&quiet>=16)||frames.length>=300)void ctrl.finish()
            }
            mic.reset()
            mic.stream.getAudioTracks().forEach(track=>{track.enabled=true})
            changePhase('listening')
            if(!keepMessage)status(context.current.suggestion?'그걸로 주세요, 또는 원하는 맛을 말씀해 주세요.':'지금 말씀해 주세요. 예: 아이스 아메리카노 두 잔')
        }catch{
            clearTimeout(timer)
            if(!signal.aborted){
                releaseCapture()
                if(!listenInBrowser(ctrl,keepMessage)){
                    ctrl.abort();changePhase('retry');status('마이크 권한을 확인하거나 직접 주문을 입력해 주세요.')
                }
            }
        }
    }

    function toggleListen(){
        if(phaseRef.current==='starting'||busyPhases.includes(phaseRef.current))return
        if(phaseRef.current==='listening'){finishSpeaking();return}
        void startListening()
    }
    function reviewOrder(){
        if(!latest.current.length||busyPhases.includes(phaseRef.current))return
        void submit('주문 확인',true)
    }
    const draft=cart.length?cart.map(item=>(MENUS.find(m=>m.id===item.id)?.name||'메뉴')+' × '+item.quantity).join(', ')+' · '+total(cart).toLocaleString('ko-KR')+'원':''
    return {listening:phase==='listening',speechStatus,phase,transcript,draft,level,toggleListen,stopListening,pauseListening,finishSpeaking,submit,reviewOrder}
}
