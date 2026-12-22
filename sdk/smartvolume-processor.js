/* SmartVolume Web Audio worklet — experimental linked-channel peak control. */
class SmartVolumeProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.profile = "balanced";
    this.enabled = true;
    this.envelope = 0;
    this.gain = 1;
    this.port.onmessage = (event) => {
      const data = event.data || {};
      if (data.type === "profile" && ["balanced", "cinema", "night"].includes(data.value)) this.profile = data.value;
      if (data.type === "enabled") this.enabled = Boolean(data.value);
    };
  }
  settings() {
    if (this.profile === "night") return { threshold: 0.10, ratio: 4.0, attack: 0.012, release: 0.28 };
    if (this.profile === "cinema") return { threshold: 0.25, ratio: 1.5, attack: 0.025, release: 0.40 };
    return { threshold: 0.16, ratio: 2.4, attack: 0.015, release: 0.32 };
  }
  process(inputs, outputs) {
    const input = inputs[0], output = outputs[0];
    if (!output || !output.length) return true;
    if (!input || !input.length) { for (const channel of output) channel.fill(0); return true; }
    const cfg = this.settings();
    const attackCoeff = Math.exp(-1 / (cfg.attack * sampleRate));
    const releaseCoeff = Math.exp(-1 / (cfg.release * sampleRate));
    const frames = output[0].length;
    for (let i = 0; i < frames; i++) {
      let peak = 0;
      for (let c = 0; c < input.length; c++) {
        const channel = input[c];
        if (channel && i < channel.length) peak = Math.max(peak, Math.abs(channel[i]));
      }
      const coeff = peak > this.envelope ? attackCoeff : releaseCoeff;
      this.envelope = coeff * this.envelope + (1 - coeff) * peak;
      let targetGain = 1;
      if (this.enabled && this.envelope > cfg.threshold) {
        const levelDb = 20 * Math.log10(Math.max(this.envelope, 1e-8));
        const thresholdDb = 20 * Math.log10(cfg.threshold);
        const compressedDb = thresholdDb + (levelDb - thresholdDb) / cfg.ratio;
        targetGain = Math.pow(10, (compressedDb - levelDb) / 20);
      }
      const gainCoeff = targetGain < this.gain ? attackCoeff : releaseCoeff;
      this.gain = gainCoeff * this.gain + (1 - gainCoeff) * targetGain;
      for (let c = 0; c < output.length; c++) {
        const source = input[c];
        output[c][i] = (source && i < source.length ? source[i] : 0) * (this.enabled ? this.gain : 1);
      }
    }
    return true;
  }
}
registerProcessor("smartvolume-processor", SmartVolumeProcessor);
