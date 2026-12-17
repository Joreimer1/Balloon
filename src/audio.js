// Zero-allocation Web Audio synthesizer (persistent burner node -> zero GC freezes!)

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.burnerGain = null;
    this.burnerActive = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _ensureBurnerGraph(ctx) {
    if (this.burnerGain) return;
    // Create ONE looping 1-second white noise buffer (reused forever, zero allocations)
    const bufferSize = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.burnerGain = gain;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.burnerGain && this.ctx) {
      this.burnerGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
      this.burnerActive = false;
    }
    return this.muted;
  }

  // Smoothly turn persistent burner sound on/off without creating any new buffers or nodes
  setBurner(active) {
    if (this.muted) active = false;
    if (active === this.burnerActive) return;
    this.burnerActive = active;

    if (!active) {
      if (this.burnerGain && this.ctx) {
        this.burnerGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      return;
    }

    const ctx = this._ensureCtx();
    if (!ctx) return;
    this._ensureBurnerGraph(ctx);
    this.burnerGain.gain.setTargetAtTime(0.055, ctx.currentTime, 0.035);
  }

  _tone(type, freqStart, freqEnd, dur, vol, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
    }
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(start);
    osc.stop(start + dur + 0.01);
  }

  playFuel() {
    this._tone('triangle', 380, 760, 0.2, 0.1);
  }

  playCoin() {
    this._tone('sine', 640, 880, 0.14, 0.075);
  }

  playCloseCall() {
    this._tone('triangle', 740, 1120, 0.13, 0.08);
  }

  playSonar() {
    this._tone('sine', 920, 420, 0.32, 0.09);
  }

  playHit() {
    this._tone('sawtooth', 210, 72, 0.19, 0.12);
  }

  playUpgrade() {
    this._tone('triangle', 440, 440, 0.14, 0.085, 0);
    this._tone('triangle', 554, 554, 0.14, 0.085, 0.06);
    this._tone('triangle', 659, 659, 0.16, 0.09, 0.12);
  }
}

export const sfx = new SoundFX();
