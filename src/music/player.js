// Shared Web Audio API engine that auto-discovers every track in ./tracks/*.js
// Drop in music3.js, music4.js, etc. inside src/music/tracks/ and it will be picked up automatically.

const trackModules = import.meta.glob('./tracks/*.js', { eager: true, import: 'default' });

export const tracks = Object.entries(trackModules)
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  .map(([path, data]) => {
    const fileName = path.split('/').pop().replace(/\.js$/, '');
    return {
      id: fileName,
      name: data.name || fileName,
      bpm: data.bpm ?? 56,
      arpOffsets: data.arpOffsets ?? [0.25, 0.75, 1.5, 2.25, 3.0],
      sparkle: data.sparkle ?? true,
      tone: {
        warmthHz: 2800,
        breezeGain: 0.032,
        padGain: 0.045,
        pianoGain: 0.19,
        delayGain: 0.24,
        ...data.tone,
      },
      progression: data.progression || [],
      melodies: data.melodies || [[]],
    };
  });

const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function createImpulseResponse(ctx, seconds = 4.2, decay = 2.5) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (ctx.sampleRate * 0.03)));
      const white = Math.random() * 2 - 1;
      const alpha = 0.22 + (1 - t) * 0.16;
      lp += alpha * (white - lp);
      data[i] = lp * env;
    }
  }
  return buffer;
}

function createBreezeBuffer(ctx, seconds = 8) {
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.025 * white) / 1.025;
      data[i] = last * 2.8;
    }
    const fade = Math.floor(ctx.sampleRate * 0.5);
    for (let i = 0; i < fade; i += 1) {
      const k = i / fade;
      data[i] = data[i] * k + data[length - fade + i] * (1 - k);
    }
  }
  return buffer;
}

class MusicPlayer {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.warmTone = null;
    this.dryBus = null;
    this.wetBus = null;
    this.delayBus = null;
    this.delayL = null;
    this.delayR = null;
    this.breezeGain = null;
    this.timer = null;
    this.trackIndex = -1; // -1 = off
    this.barIndex = 0;
    this.nextBarTime = 0;
    this.activeVoices = new Set();
    this.token = 0;
  }

  get currentTrack() {
    return this.trackIndex >= 0 ? tracks[this.trackIndex] : null;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 24;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.08;
    compressor.release.value = 0.4;

    const warmTone = ctx.createBiquadFilter();
    warmTone.type = 'lowpass';
    warmTone.frequency.value = 2800;
    warmTone.Q.value = 0.5;

    const toneLfo = ctx.createOscillator();
    const toneLfoGain = ctx.createGain();
    toneLfo.type = 'sine';
    toneLfo.frequency.value = 0.045;
    toneLfoGain.gain.value = 320;
    toneLfo.connect(toneLfoGain).connect(warmTone.frequency);
    toneLfo.start();

    warmTone.connect(compressor).connect(master).connect(ctx.destination);

    const dryBus = ctx.createGain();
    dryBus.gain.value = 0.72;
    dryBus.connect(warmTone);

    const reverb = ctx.createConvolver();
    reverb.buffer = createImpulseResponse(ctx, 4.2, 2.5);
    const wetBus = ctx.createGain();
    wetBus.gain.value = 0.58;
    wetBus.connect(reverb).connect(warmTone);

    const delayBus = ctx.createGain();
    delayBus.gain.value = 0.24;
    const delayL = ctx.createDelay(2.0);
    const delayR = ctx.createDelay(2.0);
    delayL.delayTime.value = 0.8;
    delayR.delayTime.value = 1.2;

    const delayFilterL = ctx.createBiquadFilter();
    const delayFilterR = ctx.createBiquadFilter();
    delayFilterL.type = 'lowpass';
    delayFilterR.type = 'lowpass';
    delayFilterL.frequency.value = 1500;
    delayFilterR.frequency.value = 1350;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.26;
    fbR.gain.value = 0.22;

    const panL = ctx.createStereoPanner();
    const panR = ctx.createStereoPanner();
    panL.pan.value = -0.45;
    panR.pan.value = 0.45;

    delayBus.connect(delayL).connect(delayFilterL);
    delayFilterL.connect(fbL).connect(delayR);
    delayFilterL.connect(panL).connect(wetBus);

    delayBus.connect(delayR).connect(delayFilterR);
    delayFilterR.connect(fbR).connect(delayL);
    delayFilterR.connect(panR).connect(wetBus);

    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.value = 420;
    breezeFilter.Q.value = 0.7;

    const breezeGain = ctx.createGain();
    breezeGain.gain.value = 0.032;

    const breezeLfo = ctx.createOscillator();
    const breezeLfoGain = ctx.createGain();
    breezeLfo.type = 'sine';
    breezeLfo.frequency.value = 0.07;
    breezeLfoGain.gain.value = 140;
    breezeLfo.connect(breezeLfoGain).connect(breezeFilter.frequency);
    breezeLfo.start();

    const breeze = ctx.createBufferSource();
    breeze.buffer = createBreezeBuffer(ctx);
    breeze.loop = true;
    breeze.connect(breezeFilter).connect(breezeGain).connect(wetBus);
    breeze.start();

    this.master = master;
    this.warmTone = warmTone;
    this.dryBus = dryBus;
    this.wetBus = wetBus;
    this.delayBus = delayBus;
    this.delayL = delayL;
    this.delayR = delayR;
    this.breezeGain = breezeGain;
  }

  applyTrackTone(track) {
    if (!this.ctx || !track) return;
    const now = this.ctx.currentTime;
    const beat = 60 / track.bpm;
    this.warmTone.frequency.setTargetAtTime(track.tone.warmthHz, now, 0.25);
    this.breezeGain.gain.setTargetAtTime(track.tone.breezeGain, now, 0.35);
    this.delayBus.gain.setTargetAtTime(track.tone.delayGain, now, 0.25);
    this.delayL.delayTime.setTargetAtTime(Math.min(1.9, beat * 0.75), now, 0.1);
    this.delayR.delayTime.setTargetAtTime(Math.min(1.9, beat * 1.125), now, 0.1);
  }

  trackVoice(osc, stopAt) {
    this.activeVoices.add(osc);
    osc.onended = () => this.activeVoices.delete(osc);
    osc.stop(stopAt);
  }

  stopScheduledVoices(atTime) {
    const t = Math.max(this.ctx.currentTime, atTime);
    this.activeVoices.forEach((osc) => {
      try { osc.stop(t); } catch { /* already stopped */ }
    });
    this.activeVoices.clear();
  }

  playPiano(track, midi, startTime, duration = 3.2, velocity = 0.45, sendDelay = true) {
    const ctx = this.ctx;
    const freq = midiToHz(midi);
    const jitter = (Math.random() - 0.5) * 0.025;
    const t = Math.max(ctx.currentTime + 0.01, startTime + jitter);

    const env = ctx.createGain();
    const peak = velocity * track.tone.pianoGain;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peak, t + 0.024);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.28), t + duration * 0.38);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const cutoff = Math.min(2600, 620 + velocity * 1400 + (midi - 48) * 18);
    filter.frequency.setValueAtTime(cutoff * 1.35, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, cutoff * 0.48), t + duration * 0.75);
    filter.Q.value = 0.6;

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq, t);
    osc2.detune.setValueAtTime(3.2, t);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 2, t);
    const osc3Gain = ctx.createGain();
    osc3Gain.gain.setValueAtTime(0.14 * velocity, t);
    osc3Gain.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(1.1, duration * 0.4));

    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(Math.max(-0.55, Math.min(0.55, (midi - 62) * 0.022)), t);

    osc1.connect(filter);
    osc2.connect(filter);
    osc3.connect(osc3Gain).connect(filter);
    filter.connect(env).connect(pan);
    pan.connect(this.dryBus);
    pan.connect(this.wetBus);
    if (sendDelay) pan.connect(this.delayBus);

    const stopAt = t + duration + 0.05;
    osc1.start(t);
    osc2.start(t);
    osc3.start(t);
    this.trackVoice(osc1, stopAt);
    this.trackVoice(osc2, stopAt);
    this.trackVoice(osc3, stopAt);
  }

  playPad(track, notes, startTime, duration) {
    const ctx = this.ctx;
    const t = Math.max(ctx.currentTime + 0.01, startTime);

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(520, t);
    padFilter.frequency.linearRampToValueAtTime(760, t + duration * 0.45);
    padFilter.frequency.linearRampToValueAtTime(440, t + duration);
    padFilter.Q.value = 0.5;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(track.tone.padGain, t + 1.6);
    env.gain.setValueAtTime(track.tone.padGain * 0.92, t + duration - 2.2);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    padFilter.connect(env);
    env.connect(this.dryBus);
    env.connect(this.wetBus);

    notes.forEach((midi, i) => {
      const freq = midiToHz(midi);
      [-4.5, 4.5].forEach((detune) => {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(detune, t);
        const g = ctx.createGain();
        g.gain.value = osc.type === 'triangle' ? 0.35 : 0.7;
        osc.connect(g).connect(padFilter);
        osc.start(t);
        this.trackVoice(osc, t + duration + 0.08);
      });
    });
  }

  scheduleBar(track, barIdx, t) {
    const { progression, melodies, arpOffsets, sparkle } = track;
    if (!progression.length) return;

    const beat = 60 / track.bpm;
    const bar = beat * 4;
    const step = barIdx % progression.length;
    const cycle = Math.floor(barIdx / progression.length);
    const chord = progression[step];

    if (chord.pad?.length) this.playPad(track, chord.pad, t, bar + 1.9);
    if (chord.bass?.[0] != null) this.playPiano(track, chord.bass[0], t, 4.6, 0.38, false);
    if (chord.bass?.[1] != null) this.playPiano(track, chord.bass[1], t + beat * 2.0, 2.8, 0.24, false);

    if (chord.arp?.length) {
      chord.arp.forEach((midi, i) => {
        const offset = arpOffsets[i] ?? i * 0.65;
        const vel = 0.27 + (i === 0 || i === 3 ? 0.06 : 0);
        this.playPiano(track, midi, t + beat * offset, 3.1, vel, i >= 2);
      });

      if (sparkle && step % 2 === 0 && (cycle + step) % 3 !== 1) {
        this.playPiano(track, chord.arp[chord.arp.length - 1] + 12, t + beat * 3.5, 3.4, 0.19, true);
      }
    }

    const phrase = melodies[cycle % melodies.length]?.[step] || [];
    phrase.forEach(([offset, midi, vel, dur]) => {
      this.playPiano(track, midi, t + beat * offset, dur * beat + 1.4, vel, true);
    });
  }

  scheduler = () => {
    const track = this.currentTrack;
    if (!track || !this.ctx) return;

    const beat = 60 / track.bpm;
    const bar = beat * 4;
    const lookahead = 1.2;

    // If the tab was backgrounded/throttled, jump forward cleanly instead of stacking missed bars
    if (this.nextBarTime < this.ctx.currentTime) {
      this.nextBarTime = this.ctx.currentTime + 0.05;
    }

    while (this.nextBarTime < this.ctx.currentTime + lookahead) {
      this.scheduleBar(track, this.barIndex, this.nextBarTime);
      this.barIndex += 1;
      this.nextBarTime += bar;
    }
    this.timer = window.setTimeout(this.scheduler, 250);
  };

  async play(index) {
    if (!tracks.length) return -1;
    const target = ((index % tracks.length) + tracks.length) % tracks.length;
    const wasPlaying = this.trackIndex >= 0;

    this.init();
    if (!this.ctx || !this.master) return -1;

    this.token += 1;
    const token = this.token;
    window.clearTimeout(this.timer);

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (token !== this.token) return this.trackIndex;

    const now = this.ctx.currentTime;
    const startAt = wasPlaying ? now + 0.3 : now + 0.08;
    this.master.gain.cancelScheduledValues(now);

    if (wasPlaying) {
      // Gentle hush between tracks so different keys never clash
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.linearRampToValueAtTime(0.0001, now + 0.25);
      this.stopScheduledVoices(now + 0.27);
      this.master.gain.setValueAtTime(0.0001, startAt);
    } else {
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), startAt);
    }

    this.trackIndex = target;
    this.barIndex = 0;
    const track = this.currentTrack;
    this.applyTrackTone(track);

    this.nextBarTime = startAt;
    this.master.gain.linearRampToValueAtTime(0.88, startAt + (wasPlaying ? 0.9 : 1.4));

    this.scheduler();
    return this.trackIndex;
  }

  stop() {
    if (!this.ctx || !this.master) {
      this.trackIndex = -1;
      return -1;
    }
    this.token += 1;
    const token = this.token;
    this.trackIndex = -1;
    window.clearTimeout(this.timer);

    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.linearRampToValueAtTime(0.0001, now + 0.85);
    this.stopScheduledVoices(now + 0.9);

    window.setTimeout(() => {
      if (token === this.token && this.trackIndex < 0 && this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }, 950);
    return -1;
  }

  // Cycles: Off -> Track 1 -> Track 2 -> ... -> Off
  cycle() {
    if (!tracks.length) return Promise.resolve(-1);
    if (this.trackIndex < tracks.length - 1) {
      return this.play(this.trackIndex + 1);
    }
    return Promise.resolve(this.stop());
  }
}

export const music = new MusicPlayer();
