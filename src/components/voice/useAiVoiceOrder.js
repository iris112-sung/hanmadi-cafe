import {useEffect, useRef, useState} from 'react'
import {MENUS, total, revision} from '../menu/menuData'
import {interpret} from '../menu/order'
import {speakWithCaptions} from './koreanSpeech'

async function call(op, data, signal) {
    const audio=op==='listen'
    const r=await fetch('/api/voice?op='+op,{
        method:'POST', headers:{'Content-Type':audio?'application/octet-stream':'application/json'},
        body:audio?data:JSON.stringify(data),signal:AbortSignal.any([signal,AbortSignal.timeout(49000)])
    })
    if(!r.ok) throw Error('매장 PC에 연결할 수 없어요. 직접 입력하거나 터치로 주문해 주세요.')
    return op==='speak'?r.arrayBuffer():r.json()
}

export function useAiVoiceOrder({cart,onCartChange,onComplete,onCheckoutReady,onRecommend}) {
    const [phase,setPhase]=useState('idle')
    const [speechStatus,status]=useState('')
    const [transcript,heard]=useState('')
    const [draft,setDraft]=useState('')
    const job=useRef(null)
    const context=useRef({})
    const latest=useRef(cart)
    const server=useRef({ready:null,checked:0})
    useEffect(()=>{if(latest.current!==cart){ context.current={}; job.current?.abort() } latest.current=cart},[cart])

    function stopListening(){
        job.current?.abort()
        job.current=null
        context.current={}
        setPhase('idle');status('');heard('');setDraft('')
    }
    useEffect(()=>()=>{job.current?.abort()},[])
    function next(){
        job.current?.abort()
        const ctrl=job.current=new AbortController()
        if(window.AudioContext){
            try{
                ctrl.audio=new AudioContext()
                ctrl.audio.resume().catch(()=>{})
                ctrl.signal.addEventListener('abort',()=>ctrl.audio.close().catch(()=>{}))
            }catch{ /* 텍스트 입력은 계속 지원 */ }
        }
        return ctrl
    }
    function reviewOrder(){
        if(!latest.current.length || phase==='analyzing')return
        const lines=latest.current
        stopListening()
        onCheckoutReady(lines)
    }
    async function guide(ctrl,message){
        if(ctrl.signal.aborted)return
        status(message);setPhase('preparing')
        try{
            if(!ctrl.audio||ctrl.audio.state!=='running')throw Error()
            const wave=await call('speak',{text:message,voice:'F2',speed:1.04},ctrl.signal)
            if(ctrl.signal.aborted)return
            const src=ctrl.audio.createBufferSource()
            src.buffer=await ctrl.audio.decodeAudioData(wave)
            if(ctrl.signal.aborted)return
            src.connect(ctrl.audio.destination)
            setPhase('speaking')
            await new Promise(resolve=>{src.onended=resolve;ctrl.signal.addEventListener('abort',resolve,{once:true});src.start()})
        }catch{
            if(!ctrl.signal.aborted){
                try{await speakWithCaptions({message,signal:ctrl.signal,onCaption:()=>setPhase('speaking')})}catch{ /* 메시지는 계속 표시합니다. */ }
            }
        }
        if(!ctrl.signal.aborted)setPhase('retry')
    }
    async function submit(t,spokenInput=false) {
        if(!t.trim()||phase==='analyzing')return
        const ctrl=next()
        const text=t.trim().slice(0,200)
        heard(text);setPhase('analyzing');status('주문 내용을 확인하고 있어요.')
        const previous=latest.current
        try{
            let result
            try{
                result=await call('order',{text,cart:previous,context:context.current,revision},ctrl.signal)
                if(typeof result.action!=='string'||!result.context||!Array.isArray(result.cart))throw Error('주문 서버를 갱신 중이에요.')
            }catch{
                if(ctrl.signal.aborted)return
                result=interpret(text,previous,null,context.current)
                result.message+=' (기본 메뉴 인식)'
            }
            if(ctrl.signal.aborted)return
            if(result.action==='complete' && context.current.pending && previous.length){
                await guide(ctrl,result.message)
                if(ctrl.signal.aborted)return
                stopListening()
                onComplete(previous)
                return
            }
            context.current=result.context||{}
            if(result.suggestion)onRecommend?.({menuIds:[result.suggestion],keywords:[],source:'ai'})
            latest.current=result.cart
            onCartChange(result.cart)
            setDraft(result.cart.map(item=>MENUS.find(m=>m.id===item.id).name+' × '+item.quantity).join(', ')+
                (result.cart.length?' · '+total(result.cart).toLocaleString('ko-KR')+'원':''))
            await guide(ctrl,result.message)
            if(spokenInput && !ctrl.signal.aborted && ['add','set','remove','clear','checkout','recommend','soldOut','ask','unknown','info','cancel'].includes(result.action)){
                await toggleListen()
            }
        }catch(err){if(!ctrl.signal.aborted){status(err.message);setPhase('retry')}}
    }
    async function serverReady(signal){
        if(Date.now()-server.current.checked<15000)return server.current.ready
        let ready=false
        try{
            const response=await fetch('/api/voice?op=status',{signal:AbortSignal.any([signal,AbortSignal.timeout(5000)])})
            ready=response.ok&&(await response.json()).ready===true
        }catch{ /* 브라우저 지원 여부를 확인합니다. */ }
        if(!signal.aborted)server.current={ready,checked:Date.now()}
        return ready
    }
    function listenInBrowser(ctrl){
        const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
        if(!Recognition)return false
        const recognition=new Recognition()
        recognition.lang='ko-KR'
        recognition.interimResults=false
        recognition.maxAlternatives=1
        let received=false
        recognition.onstart=()=>{
            if(ctrl.signal.aborted)return
            setPhase('listening')
            status('브라우저 기본 음성 인식으로 듣고 있어요. 메뉴나 주문 내용을 말씀해 주세요.')
        }
        recognition.onresult=event=>{
            if(ctrl.signal.aborted)return
            const text=event.results[event.resultIndex]?.[0]?.transcript
            if(text?.trim()){
                received=true
                void submit(text,true)
            }
        }
        recognition.onerror=()=>{
            if(ctrl.signal.aborted)return
            status('음성을 인식하지 못했어요. 다시 시도하거나 직접 입력해 주세요.')
            setPhase('retry')
        }
        recognition.onend=()=>{
            if(!ctrl.signal.aborted&&!received)setPhase('retry')
        }
        ctrl.signal.addEventListener('abort',()=>{try{recognition.abort()}catch{ /* 이미 종료됨 */ }},{once:true})
        ctrl.finish=()=>recognition.stop()
        try{recognition.start();return true}catch{return false}
    }
    async function toggleListen(){
        if(phase==='analyzing')return
        if(phase==='listening'&&job.current?.finish){job.current.finish();return}
        const ctrl=next()
        const {signal}=ctrl
        setPhase('starting');heard('');status('마이크 권한을 허용하거나 아래에 주문을 입력해 주세요.')
        try{
            if(!await serverReady(signal)){
                if(signal.aborted)return
                if(listenInBrowser(ctrl))return
                throw Error()
            }
            if(signal.aborted)return
            if(!navigator.mediaDevices?.getUserMedia)throw Error()
            const ctx=new AudioContext({sampleRate:16000})
            const timeout=setTimeout(()=>{
                if(!signal.aborted){
                    ctrl.abort()
                    setPhase('retry')
                    status('마이크를 열지 못했어요. 주문을 입력하거나 권한을 확인해 주세요.')
                }
            },12000)
            signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true})
            const close=()=>{if(ctx.state!=='closed')ctx.close().catch(()=>{})}
            signal.addEventListener('abort',close,{once:true})
            await ctx.resume()
            await ctx.audioWorklet.addModule('/capture.js')
            if(signal.aborted)return
            const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}})
            clearTimeout(timeout)
            const release=()=>{stream.getTracks().forEach(t=>t.stop());close()}
            if(signal.aborted){release();return}
            signal.addEventListener('abort',release,{once:true})
            const node=new AudioWorkletNode(ctx,'capture')
            ctx.createMediaStreamSource(stream).connect(node)
            node.connect(ctx.destination)
            setPhase('listening');status(context.current.pending?'시연 주문을 확정하려면 네, 보류하려면 아니요라고 말해 주세요.':context.current.suggestion?'그걸로 줘, 또는 원하는 맛을 말해 주세요.':'예를 들어 “아이스 아메리카노 두 잔”이라고 말해 주세요.')
            const frames=[]
            let spoken=0,quiet=0,done=false
            ctrl.finish=async()=>{
                if(done||signal.aborted)return
                done=true;release()
                if(spoken<3){setPhase('retry');status('목소리가 작아요. 다시 말씀해 주세요.');return}
                setPhase('analyzing');status('음성을 글로 바꾸고 있어요.')
                try{
                    const {text}=await call('listen',new Blob(frames),signal)
                    if(signal.aborted)return
                    if(!text?.trim())throw Error()
                    await submit(text,true)
                }catch{if(!signal.aborted){setPhase('retry');status('음성을 확인하지 못했어요. 직접 입력하거나 다시 시도해 주세요.')}}
            }
            node.port.onmessage=({data})=>{
                if(done||signal.aborted)return
                frames.push(data)
                const sound=data.some(v=>Math.abs(v)>850)
                if(sound){spoken++;quiet=0}else quiet++
                if((spoken>=3&&quiet>=20)||frames.length>=270)ctrl.finish()
            }
        }catch{
            if(!signal.aborted){ctrl.abort();setPhase('retry');status('마이크 권한을 확인하거나 아래에 주문을 입력해 주세요.')}
        }
    }
    return {listening:phase==='listening',speechStatus,phase,transcript,draft,toggleListen,stopListening,submit,reviewOrder}
}
