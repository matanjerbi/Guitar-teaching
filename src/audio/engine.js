// מנוע האודיו: מיקרופון → ניתוח בזמן אמת, מטרונום מדויק, והקלטה לשמיעה חוזרת.
import { Analyzer, OnsetDetector } from './analysis.js';
import workletUrl from './capture-worklet.js?url';
import { chordBuffer, noteBuffer } from './synth.js';

class Engine {
  constructor() {
    this.ctx = null; this.stream = null; this.listeners = new Set();
    this.level = 0; this.frames = []; this.ready = false;
  }

  async start() {
    if (this.ready) { if (this.ctx.state === 'suspended') await this.ctx.resume(); return; }
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    await this.ctx.audioWorklet.addModule(workletUrl);
    const src = this.ctx.createMediaStreamSource(this.stream);
    const node = new AudioWorkletNode(this.ctx, 'gp-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    const mute = this.ctx.createGain(); mute.gain.value = 0;
    src.connect(node); node.connect(mute); mute.connect(this.ctx.destination);
    this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination);
    this.resetAnalysis();
    node.port.onmessage = (ev) => this.onChunk(ev.data);
    this.ready = true;
  }

  resetAnalysis(opts = {}) {
    const sr = this.ctx.sampleRate;
    this.an = new Analyzer(sr, { pitch: opts.pitch ?? true });
    this.od = new OnsetDetector({ gate: this.gate || 0.006, rel: 0.3 * (this.sens || 1) });
  }
  setSensitivity(gate, sens = 1) { this.gate = gate; this.sens = sens; if (this.ctx) this.resetAnalysis(); }

  onChunk({ start, data }) {
    const frs = this.an.push(data, start);
    for (const f of frs) {
      this.level = this.level * 0.85 + f.rms * 0.15;
      this.frames.push(f);
      if (this.frames.length > 600) this.frames.splice(0, 200);
      const o = this.od.step(f);
      for (const l of this.listeners) { l.frame?.(f); if (o) l.onset?.(o); }
    }
  }

  listen(l) { this.listeners.add(l); return () => this.listeners.delete(l); }
  now() { return this.ctx ? this.ctx.currentTime : 0; }
  outLatency() { return this.ctx ? (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0) : 0; }
  defaultLatency() { return this.outLatency() + 0.06; }

  // קליקים: גבוהים (4kHz) כדי לא להפריע לזיהוי
  click(t, accent = false, vol = 0.6, dest = this.out) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'square'; o.frequency.value = accent ? 5200 : 4200;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * (accent ? 0.5 : 0.32), t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.04);
  }
  // מתזמן סדרת קליקים, מחזיר פונקציית עצירה
  metronome(times, accents, vol) {
    const bus = this.ctx.createGain(); bus.connect(this.out);
    times.forEach((t, i) => this.click(t, accents[i], vol, bus));
    return () => { try { bus.disconnect(); } catch {} };
  }

  playChord(chord, opts) { if (!this.ctx) return; const s = this.ctx.createBufferSource(); s.buffer = chordBuffer(this.ctx, chord, opts); s.connect(this.out); s.start(); }
  playNote(midi) { if (!this.ctx) return; const s = this.ctx.createBufferSource(); s.buffer = noteBuffer(this.ctx, midi); s.connect(this.out); s.start(); }

  // הקלטה
  startRecording() {
    this.rec = null; this.recChunks = [];
    if (!window.MediaRecorder) return null;
    try {
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported?.(m));
      this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
      this.rec.ondataavailable = (e) => e.data.size && this.recChunks.push(e.data);
      this.rec.start();
      this.recStart = this.ctx.currentTime;
      return this.recStart;
    } catch { this.rec = null; return null; }
  }
  stopRecording() {
    return new Promise((res) => {
      if (!this.rec || this.rec.state === 'inactive') return res(null);
      this.rec.onstop = () => res(URL.createObjectURL(new Blob(this.recChunks, { type: this.rec.mimeType || 'audio/webm' })));
      this.rec.stop();
    });
  }
}

export const engine = new Engine();
