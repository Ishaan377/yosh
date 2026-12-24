// Hands microphone sound to the page in blocks of 512 samples.
registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(512); this.n = 0 }
  process(inputs) {
    const channel = inputs[0][0]
    if (channel) for (const v of channel) { this.block[this.n++] = v; if (this.n === 512) { this.port.postMessage(this.block.slice()); this.n = 0 } }
    return true
  }
})
