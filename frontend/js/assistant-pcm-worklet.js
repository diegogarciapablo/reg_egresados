class AssistantPcmCapture extends AudioWorkletProcessor {
  constructor({ processorOptions: { seconds } }) {
    super();
    this.samples = new Float32Array(sampleRate * seconds);
    this.length = 0;
    this.port.onmessage = () => this.finish();
  }

  finish() {
    if (!this.samples) return;
    const samples = this.samples.subarray(0, this.length);
    this.samples = null;
    this.port.postMessage(samples, [samples.buffer]);
  }

  process(inputs) {
    if (!this.samples) return false;
    const channel = inputs[0]?.[0];
    if (channel) {
      const frames = channel.subarray(0, this.samples.length - this.length);
      this.samples.set(frames, this.length);
      this.length += frames.length;
      if (this.length === this.samples.length) this.finish();
    }
    return Boolean(this.samples);
  }
}

registerProcessor("assistant-pcm-capture", AssistantPcmCapture);
