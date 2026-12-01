// Every sound in Neon Market Rush is synthesised live with WebAudio: no audio
// files, no network. A tiny step sequencer keeps a night-market bass pulse
// going under the game, and one-shot blips cover pickups, dashes and hits.

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let stepIndex = 0;

  // The bass line walks a minor groove; the hats tick on the off-beats.
  const BASS = [55, 0, 55, 0, 65.41, 0, 55, 0, 49, 0, 49, 0, 58.27, 0, 73.42, 0];
  const STEP_MS = 145;

  function ensure() {
    if (context) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (!context || muted) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, when = 0) {
    if (!context || muted) return;
    const t0 = context.currentTime + when;
    const len = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  function musicStep() {
    if (!context || muted) return;
    const bass = BASS[stepIndex % BASS.length];
    if (bass > 0) {
      const t0 = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = bass;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.5, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + STEP_MS / 1000);
      osc.connect(gain);
      gain.connect(musicGain);
      osc.start(t0);
      osc.stop(t0 + STEP_MS / 1000 + 0.05);
    }
    if (stepIndex % 2 === 1) noise(0.03, 0.12, 8000);
    stepIndex += 1;
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      musicTimer = window.setInterval(musicStep, STEP_MS);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    pickup(combo) {
      const base = 520 + Math.min(combo, 8) * 55;
      tone(base, 0.09, 'sine', 0.35);
      tone(base * 1.5, 0.12, 'sine', 0.25, 0.05);
    },
    dash() {
      noise(0.22, 0.3, 1400);
      tone(220, 0.18, 'sawtooth', 0.12, 0, 660);
    },
    hit() {
      tone(140, 0.3, 'square', 0.3, 0, 55);
      noise(0.3, 0.35, 300);
    },
    powerup() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'triangle', 0.28, i * 0.06));
    },
    waveClear() {
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.3, i * 0.07));
    },
    waveStart() {
      tone(330, 0.12, 'square', 0.2);
      tone(440, 0.16, 'square', 0.2, 0.1);
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.3, i * 0.16));
    },
    nearMiss() {
      tone(880, 0.06, 'sine', 0.18, 0, 1320);
    },
  };
}
