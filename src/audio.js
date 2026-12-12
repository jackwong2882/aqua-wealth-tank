/**
 * Lightweight Web Audio synthesizer for crisp underwater SFX, equipment audio,
 * and a gentle cheerful procedural aquarium background music loop.
 */

// Cheerful relaxing tropical pentatonic/major-7th pattern (Hz) at ~92 BPM
const BGM_MELODY = [
  523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 659.25, // Cmaj7
  440.0,  523.25, 659.25, 783.99, 659.25, 523.25, 493.88, 523.25, // Am7
  349.23, 440.0,  523.25, 659.25, 523.25, 440.0,  392.0,  440.0,  // Fmaj7
  392.0,  493.88, 587.33, 659.25, 783.99, 659.25, 587.33, 493.88, // G6
];

const BGM_CHORDS = [
  [261.63, 329.63, 392.0],  // C
  [220.0,  261.63, 329.63], // Am
  [174.61, 220.0,  261.63], // F
  [196.0,  246.94, 329.63], // G6
];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.8;

    this.bgmEnabled = true;
    this.bgmVolume = 0.7;
    this.tabHidden = false;
    this.unlocked = false;

    this._bgmTimer = null;
    this._bgmStep = 0;
    this._bgmBus = null;
  }

  _getRawContext() {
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

  ensureContext() {
    if (this.muted || this.volume <= 0.001) return null;
    return this._getRawContext();
  }

  unlockAudio() {
    this.unlocked = true;
    this._syncBgmState();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._syncBgmState();
  }

  setVolume(volume) {
    const v = Number(volume);
    this.volume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8;
  }

  setBgmEnabled(enabled) {
    this.bgmEnabled = Boolean(enabled);
    this._syncBgmState();
  }

  setBgmVolume(volume) {
    const v = Number(volume);
    this.bgmVolume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.7;
    if (this._bgmBus && this.ctx) {
      this._bgmBus.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.06);
    }
    this._syncBgmState();
  }

  setTabHidden(hidden) {
    this.tabHidden = Boolean(hidden);
    this._syncBgmState();
  }

  _syncBgmState() {
    const shouldPlay =
      this.unlocked &&
      !this.muted &&
      this.bgmEnabled &&
      this.bgmVolume > 0.005 &&
      !this.tabHidden;

    if (shouldPlay && !this._bgmTimer) {
      this._startBgm();
    } else if (!shouldPlay && this._bgmTimer) {
      this._stopBgm();
    }
  }

  _startBgm() {
    const ctx = this._getRawContext();
    if (!ctx || this._bgmTimer) return;

    if (!this._bgmBus) {
      this._bgmBus = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      this._bgmBus.connect(filter);
      filter.connect(ctx.destination);
    }
    this._bgmBus.gain.setValueAtTime(this.bgmVolume, ctx.currentTime);

    const stepMs = 325; // ~92 BPM cheerful gentle tempo
    this._bgmTimer = setInterval(() => {
      if (this.muted || !this.bgmEnabled || this.tabHidden || !this.ctx) return;
      if (this.ctx.state === 'suspended') return;
      this._playBgmStep();
    }, stepMs);
  }

  _stopBgm() {
    if (this._bgmTimer) {
      clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _playBgmStep() {
    const ctx = this.ctx;
    if (!ctx || !this._bgmBus) return;
    const now = ctx.currentTime;
    const step = this._bgmStep % BGM_MELODY.length;
    this._bgmStep++;

    // Brighter cheerful kalimba/marimba pluck
    const freq = BGM_MELODY[step];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = step % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.135, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    osc.connect(gain);
    gain.connect(this._bgmBus);
    osc.start(now);
    osc.stop(now + 0.48);

    // Warm pad chord + gentle bass root at the start of every 8-step bar
    if (step % 8 === 0) {
      const bar = Math.floor(step / 8) % BGM_CHORDS.length;
      const chord = BGM_CHORDS[bar];
      chord.forEach((cFreq) => {
        const pOsc = ctx.createOscillator();
        const pGain = ctx.createGain();
        pOsc.type = 'sine';
        pOsc.frequency.setValueAtTime(cFreq, now);
        pGain.gain.setValueAtTime(0.0001, now);
        pGain.gain.linearRampToValueAtTime(0.052, now + 0.42);
        pGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.45);
        pOsc.connect(pGain);
        pGain.connect(this._bgmBus);
        pOsc.start(now);
        pOsc.stop(now + 2.5);
      });

      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(chord[0] * 0.5, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(0.055, now + 0.08);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      bassOsc.connect(bassGain);
      bassGain.connect(this._bgmBus);
      bassOsc.start(now);
      bassOsc.stop(now + 2.25);
    }
  }

  _gain(base) {
    return Math.max(0.001, base * this.volume);
  }

  playVolumePreview() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(this._gain(0.08), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playDropFood() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.08);
    gain.gain.setValueAtTime(this._gain(0.08), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playEat() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);
    gain.gain.setValueAtTime(this._gain(0.07), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  playPooMoney() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.11);
    gain.gain.setValueAtTime(this._gain(0.06), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playCollectCoin(isGem = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = isGem ? [880, 1175, 1568] : [784, 1046.5];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.045;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(this._gain(0.09), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  // Equipment SFX: soft watery air-stone bubble bloop
  playAirBubble() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const base = 360 + Math.random() * 140;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + 0.09);
    gain.gain.setValueAtTime(this._gain(0.032), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Equipment SFX: Auto-Feeder mechanical click + spring pellet launch
  playAutoFeeder() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(220, now);
    click.frequency.exponentialRampToValueAtTime(120, now + 0.035);
    clickGain.gain.setValueAtTime(this._gain(0.035), now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    click.connect(clickGain);
    clickGain.connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.045);

    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(410, now + 0.04);
    pop.frequency.exponentialRampToValueAtTime(740, now + 0.12);
    popGain.gain.setValueAtTime(this._gain(0.05), now + 0.04);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    pop.connect(popGain);
    popGain.connect(ctx.destination);
    pop.start(now + 0.04);
    pop.stop(now + 0.15);
  }

  // Equipment SFX: Sunken Treasure Chest wooden lid creak/pop + golden shimmer
  playChestOpen() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [659.25, 880, 1174.66];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(this._gain(0.06), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  // Equipment SFX: Robo-Hermit Crab snappy claw grab
  playCrabGrab() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.045);
    gain.gain.setValueAtTime(this._gain(0.045), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playSelectFish() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.07);
    gain.gain.setValueAtTime(this._gain(0.065), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playSellFish() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.045;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(this._gain(0.085), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  playAchievement() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.06;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(this._gain(0.095), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  playPurchase() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(this._gain(0.1), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playError() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.14);
    gain.gain.setValueAtTime(this._gain(0.06), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  // Pufferfish playful "boing-pop!" inflation SFX
  playPufferInflate() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.25);
    gain.gain.setValueAtTime(this._gain(0.11), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  // Pufferfish comical "pffft-bloop" deflation SFX
  playPufferDeflate() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(460, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.22);
    gain.gain.setValueAtTime(this._gain(0.08), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  _canPlayCatSfx(cooldownMs = 450) {
    if (!this.unlocked || this.muted || this.tabHidden || this.volume <= 0.001) return null;
    const nowMs = performance.now();
    if (this._lastCatSfxMs && nowMs - this._lastCatSfxMs < cooldownMs) return null;
    this._lastCatSfxMs = nowMs;
    return this.ensureContext();
  }

  // Warm dual-formant "mrr-ow~" cat meow
  playCatMeow() {
    const ctx = this._canPlayCatSfx(2500);
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(510, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.13);
    osc.frequency.exponentialRampToValueAtTime(430, now + 0.42);

    const formant1 = ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(980, now);
    formant1.frequency.linearRampToValueAtTime(1450, now + 0.14);
    formant1.frequency.linearRampToValueAtTime(860, now + 0.42);
    formant1.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this._gain(0.095), now + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

    osc.connect(formant1);
    formant1.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  // Cute rising feline "brrrp?" trill before jumping
  playCatTrill() {
    const ctx = this._canPlayCatSfx(700);
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(370, now);
    osc.frequency.exponentialRampToValueAtTime(690, now + 0.17);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 26;
    lfoGain.gain.value = 32;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this._gain(0.075), now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.20);
    osc.stop(now + 0.20);
  }

  // Soft 26 Hz amplitude-modulated warm purr during stretch
  playCatPurr() {
    const ctx = this._canPlayCatSfx(2200);
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;

    const am = ctx.createOscillator();
    const amGain = ctx.createGain();
    am.frequency.value = 26;
    amGain.gain.value = this._gain(0.032);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(this._gain(0.055), now + 0.18);
    master.gain.setValueAtTime(this._gain(0.055), now + 0.58);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);

    am.connect(amGain);
    amGain.connect(master.gain);
    osc.connect(lp);
    lp.connect(master);
    master.connect(ctx.destination);

    am.start(now);
    osc.start(now);
    am.stop(now + 0.90);
    osc.stop(now + 0.90);
  }

  // Delicate muted glass tap when cat paws the tank
  playCatGlassTap() {
    const ctx = this._canPlayCatSfx(320);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    gain.gain.setValueAtTime(this._gain(0.032), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // Tiny water-surface plip when cat dips its paw
  playCatWaterDip() {
    const ctx = this._canPlayCatSfx(450);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
    gain.gain.setValueAtTime(this._gain(0.038), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }
}

export const sound = new SoundEngine();
