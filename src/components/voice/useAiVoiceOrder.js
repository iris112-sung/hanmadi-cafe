import {useEffect, useRef, useState} from 'react'
import {MENUS, total} from '../menu/menuData'
import {interpret} from '../menu/order'

async function call(op, data, signal) {
    const audio=op==='listen'
    const r=await fetch('/api/voice?op='+op,{
        method:'POST', headers:{'Content-Type':audio?'application/octet-stream':'application/json'},
        body:audio?data:JSON.stringify(data),signal:AbortSignal.any([signal,AbortSignal.timeout(49000)])
    })
    if(!r.ok) throw Error('매장 PC에 연결할 수 없어요. 직접 입력하거나 터치로 주문해 주세요.')
    return op==='speak'?r.arrayBuffer():r.json()
}

export function useAiVoiceOrder({cart,onCartChange,onCheckoutReady,onRecommend}) {
    const [phase,setPhase]=useState('idle')
    const [speechStatus,status]=useState('')
    const [transcript,heard]=useState('')
    const [draft,setDraft]=useState('')
    const job=useRef(null)
    const latest=useRef(cart)
    useEffect(()=>{latest.current=cart},[cart])

    function stopListening(){
        job.current?.abort()
        job.current=null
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
        }catch{ /* 음성 서버가 꺼져도 메시지를 표시합니다 */ }
        if(!ctrl.signal.aborted)setPhase('retry')
    }
    async function submit(t) {
        if(!t.trim()||phase==='analyzing')return
        const ctrl=next()
        const text=t.trim().slice(0,200)
        heard(text);setPhase('analyzing');status('주문 내용을 확인하고 있어요.')
        const previous=latest.current
        try{
            let result
            try{
                result=await call('order',{text,cart:previous},ctrl.signal)
            }catch{
                if(ctrl.signal.aborted)return
                result=interpret(text,previous,null)
                result.message+=' (기본 메뉴 인식)'
            }
            if(ctrl.signal.aborted)return
            if(result.suggestion)onRecommend?.({menuIds:[result.suggestion],keywords:[],source:'ai'})
            latest.current=result.cart
            onCartChange(result.cart)
            setDraft(result.cart.map(item=>MENUS.find(m=>m.id===item.id).name+' × '+item.quantity).join(', ')+
                (result.cart.length?' · '+total(result.cart).toLocaleString('ko-KR')+'원':''))
            void guide(ctrl,result.message)
        }catch(err){if(!ctrl.signal.aborted){status(err.message);setPhase('retry')}}
    }
    async function toggleListen(){
        if(phase==='analyzing')return
        if(phase==='listening'&&job.current?.finish){job.current.finish();return}
        const ctrl=next()
        const {signal}=ctrl
        setPhase('starting');heard('');status('마이크 권한을 허용하거나 아래에 주문을 입력해 주세요.')
        try{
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
            setPhase('listening');status('예를 들어 “아이스 아메리카노 두 잔”이라고 말해 주세요.')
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
                    await submit(text)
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
