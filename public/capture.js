class Capture extends AudioWorkletProcessor {
    constructor() {
        super()
        this.samples = new Int16Array(800)
        this.index = 0
        this.port.onmessage = event => {
            if (event.data === 'reset') this.index = 0
        }
    }

    process(inputs) {
        const samples = inputs[0]?.[0]
        if (samples) {
            for (const sample of samples) {
                this.samples[this.index++] = Math.round(Math.min(1, Math.max(-1, sample)) * 32767)
                if (this.index === this.samples.length) {
                    this.port.postMessage(this.samples)
                    this.index = 0
                }
            }
        }
        return true
    }
}
registerProcessor('capture', Capture)
