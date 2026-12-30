import { useState } from "react"
import { useI18n } from "../../i18n/context"
import "./VoiceProgressPopup.css"

const barShape = [.35,.65,.9,.5,1,.72,.88,.48,.8,.58,.92,.4]

export default function VoiceProgressPopup({ phase, transcript, message, draft, level = 0, onRetry, onFinish, onPause, onClose, onType, onReview }) {
    const { t, lang } = useI18n()
    const [typed, setTyped] = useState("")
    const listening = phase === "listening"
    const busy = phase === "transcribing" || phase === "analyzing"
    const guiding = phase === "preparing" || phase === "speaking"
    const connecting = phase === "starting"
    const active = listening || busy || guiding || connecting
    const detected = level > .12

    if (phase === "idle") return null
    return (
        <aside className="voice-progress-popup" aria-label={t("voice.popupAria")} data-phase={phase}>
            <header className="voice-progress-header">
                <div className="voice-header-line">
                    <strong className="voice-progress-guide">{t("voice.guide")}</strong>
                    <button type="button" className="voice-progress-close" onClick={onClose}>{t("common.close")}</button>
                </div>
                <div className="voice-state" data-active={listening || undefined}>
                    <div className="voice-state-copy">
                        <h2 role="status"><span className={busy || connecting || phase === "preparing" ? "voice-spinner" : "voice-state-dot"} aria-hidden="true" />{t(`voice.phase.${phase}`)}</h2>
                        {listening && <p>{t(detected ? "voice.detected" : "voice.awaiting")}</p>}
                    </div>
                    {listening && (
                        <div className="voice-wave" aria-hidden="true" data-detected={detected || undefined}>
                            {barShape.map((shape,index)=><span key={index} style={{"--bar-level":Math.max(.12,level*shape)}}/>)}
                        </div>
                    )}
                </div>
            </header>
            <div className="voice-progress-body">
                <div role="status" aria-live="polite" aria-atomic="true">
                    {lang !== "ko" && <p className="voice-progress-note">{t("voice.koreanOnly")}</p>}
                    {message && <p className="voice-caption">{message}</p>}
                </div>
                <div className="voice-progress-details">
                    {transcript && (
                        <div className="voice-progress-card">
                            <strong>{t(listening ? "voice.live" : "voice.transcript")}</strong>
                            <p>“{transcript}”</p>
                        </div>
                    )}
                    {draft && <p className="voice-progress-draft"><strong>{t("voice.draft")}</strong> {draft}</p>}
                </div>
            </div>
            <div className="voice-progress-footer">
                <div className="voice-controls">
                    {listening && <button type="button" className="voice-action-primary" onClick={onFinish}>{t("voice.finish")}</button>}
                    {guiding && <button type="button" className="voice-action-primary" onClick={onRetry}>{t("voice.skipGuide")}</button>}
                    {!active && <button type="button" className="voice-action-primary" onClick={onRetry}>{t("voice.retry")}</button>}
                    {active && <button type="button" className="voice-action-cancel" onClick={()=>onPause()}>{t("voice.cancelTurn")}</button>}
                </div>
                <form className="voice-text" onSubmit={event=>{
                    event.preventDefault()
                    if (typed.trim()) { onType(typed.trim()); setTyped("") }
                }}>
                    <input aria-label="주문 직접 입력" value={typed} onChange={e=>setTyped(e.target.value)}
                        placeholder="예: 아아 두 잔" maxLength={200} disabled={busy}/>
                    <button disabled={!typed.trim() || busy}>전송</button>
                    {draft && <button type="button" disabled={busy} onClick={onReview}>{t("dock.review")}</button>}
                </form>
            </div>
        </aside>
    )
}
