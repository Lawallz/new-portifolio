/**
 * Trilha sonora gerada ao vivo com a Web Audio API (nenhum arquivo de áudio).
 * Começa desligada; só liga com um clique no botão "Som" (exigência dos navegadores).
 *
 * - Drone: três osciladores graves por um filtro passa-baixa que "respira" (LFO).
 * - Brilho: dois senos agudos bem baixos, passando por um reverb sintético.
 * - Vento: ruído branco num passa-banda; volume e timbre seguem a velocidade do scroll.
 * - Boom: varredura grave + ruído quando o planeta é clicado.
 * - Blip: nota curta e brilhante ao passar o mouse nas prévias dos projetos.
 */
class SpaceAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  async toggle() {
    if (!this.ctx) this._build();
    const now = this.ctx.currentTime;
    this.enabled = !this.enabled;
    if (this.enabled) {
      await this.ctx.resume();
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.7, now, 0.6);
    } else {
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0, now, 0.25);
      setTimeout(() => !this.enabled && this.ctx.suspend(), 1200);
    }
    this.listeners.forEach((fn) => fn(this.enabled));
  }

  _build() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    limiter.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(limiter);

    // Reverb sintético: resposta ao impulso de ruído com decaimento exponencial
    this.reverb = ctx.createConvolver();
    const seconds = 3.2;
    const impulse = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
    }
    this.reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.reverb.connect(wet).connect(this.master);

    // Drone
    this.droneFilter = ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 340;
    this.droneFilter.Q.value = 5;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.16;
    this.droneFilter.connect(droneGain).connect(this.master);
    droneGain.connect(this.reverb);
    [
      [55, 'sawtooth', -4],
      [82.41, 'triangle', 0],
      [110, 'sawtooth', 5],
    ].forEach(([freq, type, detune]) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(this.droneFilter);
      osc.start();
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 160;
    lfo.connect(lfoDepth).connect(this.droneFilter.frequency);
    lfo.start();

    // Brilho agudo (Lá e Mi), com tremolo lento
    const shimmer = ctx.createGain();
    shimmer.gain.value = 0.018;
    shimmer.connect(this.reverb);
    [440, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const trem = ctx.createGain();
      trem.gain.value = 0.5;
      const tremLfo = ctx.createOscillator();
      tremLfo.frequency.value = 0.11 + i * 0.07;
      const tremDepth = ctx.createGain();
      tremDepth.gain.value = 0.5;
      tremLfo.connect(tremDepth).connect(trem.gain);
      osc.connect(trem).connect(shimmer);
      osc.start();
      tremLfo.start();
    });

    // Vento (ruído) controlado pela velocidade do scroll
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 500;
    this.windFilter.Q.value = 0.9;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    wind.start();
  }

  /** px/s do scroll → vento mais forte e mais agudo; o drone "abre". */
  setVelocity(pxPerSecond) {
    if (!this.enabled) return;
    const t = Math.min(Math.abs(pxPerSecond) / 3000, 1);
    const now = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(t * 0.32, now, 0.12);
    this.windFilter.frequency.setTargetAtTime(420 + t * 2400, now, 0.12);
    this.droneFilter.frequency.setTargetAtTime(340 + t * 900, now, 0.2);
  }

  /** Estrondo grave para a onda de choque. */
  boom() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 1.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.9, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    osc.connect(g).connect(this.master);
    g.connect(this.reverb);
    osc.start(now);
    osc.stop(now + 1.7);

    const burst = ctx.createBufferSource();
    burst.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 0.9);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.35, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 1);
    burst.connect(lp).connect(bg).connect(this.reverb);
    burst.start(now);
    burst.stop(now + 1.1);
  }

  /** Disparo de laser (modo piloto). */
  zap() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1500, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Nota curta e cristalina (hover nos projetos). */
  blip() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [880, 987.77, 1174.66, 1318.51]; // Lá, Si, Ré, Mi
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.07, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc.connect(g).connect(this.reverb);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.4);
  }
}

export const audio = new SpaceAudio();

/** Liga o botão "Som", a tecla M, o boom do planeta e os blips dos projetos. */
export function initSound() {
  const button = document.querySelector('.sound-toggle');
  if (!button || !(window.AudioContext || window.webkitAudioContext)) {
    button?.remove();
    return () => {};
  }

  const render = (on) => {
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? 'Desligar som ambiente' : 'Ligar som ambiente');
    button.classList.toggle('is-on', on);
  };
  const offChange = audio.onChange(render);

  const onClick = () => audio.toggle();
  const onKey = (event) => {
    if (event.key.toLowerCase() !== 'm' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest?.('input, textarea, [contenteditable]')) return;
    audio.toggle();
  };
  const onShock = () => audio.boom();
  const onFire = () => audio.zap();
  const onHit = () => audio.boom();
  const onPreview = () => audio.blip();
  const previews = document.querySelectorAll('.project-preview');

  button.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  document.addEventListener('planetshock', onShock);
  document.addEventListener('pilot:fire', onFire);
  document.addEventListener('pilot:hit', onHit);
  previews.forEach((el) => el.addEventListener('pointerenter', onPreview));

  return () => {
    offChange();
    button.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('planetshock', onShock);
    document.removeEventListener('pilot:fire', onFire);
    document.removeEventListener('pilot:hit', onHit);
    previews.forEach((el) => el.removeEventListener('pointerenter', onPreview));
  };
}
