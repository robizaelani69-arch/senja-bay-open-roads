// Every sound is generated in code: a soft gamelan-tinged evening loop,
// sea wash, footsteps, a puttering engine and delivery chimes.
export function makeAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    seaWash();
    musicLoop();
  }

  function tone(freq, at, dur, type = 'sine', gain = 0.12) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  // Pelog-flavoured pentatonic bells over a warm pad, slow as the light.
  function musicLoop() {
    const scale = [261.6, 293.7, 349.2, 392.0, 466.2, 523.3, 587.3, 698.5];
    let step = 0;
    const bar = () => {
      if (!ctx) return;
      const t = ctx.currentTime + 0.08;
      const root = [130.8, 110.0, 87.3, 98.0][Math.floor(step / 8) % 4];
      tone(root, t, 3.6, 'triangle', 0.07);
      tone(root * 1.5, t, 3.6, 'sine', 0.045);
      const notes = [0, 2, 4, 3, 5, 4, 2, 1];
      for (let i = 0; i < 4; i++) {
        const idx = notes[(step + i * 2) % notes.length];
        tone(scale[idx], t + i * 0.92, 1.7, 'sine', 0.055);
        tone(scale[idx] * 2, t + i * 0.92, 0.7, 'sine', 0.016);
      }
      step += 1;
      setTimeout(bar, 3680);
    };
    bar();
  }

  function seaWash() {
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.028;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(master);
    src.start();
    lfo.start();
  }

  function engine(on, rpm = 0) {
    if (!ctx) return;
    if (on && !engineOsc) {
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      engineOsc.connect(filter).connect(engineGain).connect(master);
      engineOsc.start();
    }
    if (engineOsc) {
      engineOsc.frequency.setTargetAtTime(52 + Math.abs(rpm) * 3.4, ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(on && !muted ? 0.035 + Math.min(0.05, Math.abs(rpm) * 0.0016) : 0, ctx.currentTime, 0.12);
    }
  }

  function chime(kind) {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (kind === 'pickup') { tone(659.3, t, 0.5, 'sine', 0.11); tone(987.8, t + 0.1, 0.7, 'sine', 0.1); }
    if (kind === 'delivered') [523.3, 659.3, 784.0, 1046.5].forEach((f, i) => tone(f, t + i * 0.11, 0.85, 'sine', 0.11));
    if (kind === 'shell') { tone(1318.5, t, 0.35, 'sine', 0.09); tone(1760, t + 0.07, 0.45, 'sine', 0.07); }
    if (kind === 'door') tone(196, t, 0.16, 'square', 0.05);
    if (kind === 'step') tone(90 + Math.random() * 30, t, 0.07, 'triangle', 0.025);
  }

  return {
    start, engine, chime,
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
  };
}
