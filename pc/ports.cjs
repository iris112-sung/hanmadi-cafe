const runtime = Number(process.env.CAFE_RUNTIME_PORT || 28763)
const llm = Number(process.env.CAFE_LLM_PORT || 28764)
const stt = Number(process.env.CAFE_STT_PORT || 28765)
module.exports = { runtime, llm, stt }
