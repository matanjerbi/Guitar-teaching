// מנוע האודיו: מיקרופון → ניתוח בזמן אמת, מטרונום מדויק, והקלטה לשמיעה חוזרת.
import { Analyzer, OnsetDetector } from './analysis.js';
import workletUrl from './capture-worklet.js?url';
import { chordBuffer, noteBuffer } from './synth.js';

class Engine {
  constructor() {
    this.ctx = null; this.stream = null; this.listeners = new Set();
    this.level = 0; this.frames = []; this.ready = false;
  }

  async start({ simple = false } = {}) {
    if (this.ready) { await this.wake(); return; }
    // הגדרות "גולמיות" עדיפות למוזיקה, אבל בחלק מהמכשירים הן מחזירות שקט – אז יש גיבוי
    const raw = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: simple ? true : raw });
    this.simple = simple;
    // אוזניות בלוטות׳ עם מיקרופון גונבות לפעמים את הקלט – מעדיפים את המיקרופון של הטלפון
    try {
      const BT = /bluetooth|headset|hands-?free|buds|airpods|\bbt\b|sco/i;
      const label = this.stream.getAudioTracks()[0]?.label || '';
      if (BT.test(label)) {
        const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId && !BT.test(d.label));
        const pick = devs.find((d) => /built|internal|phone|bottom|מובנה/i.test(d.label)) || devs.find((d) => d.deviceId !== 'default') || devs[0];
        if (pick) {
          this.stream.getTracks().forEach((t) => t.stop());
          this.stream = await navigator.mediaDevices.getUserMedia({ audio: { ...(simple ? {} : raw), deviceId: { exact: pick.deviceId } } });
        }
      }
      this.inputLabel = this.stream.getAudioTracks()[0]?.label || '';
      this.btInput = BT.test(this.inputLabel);
    } catch {}
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    const src = this.ctx.createMediaStreamSource(this.stream);
    const mute = this.ctx.createGain(); mute.gain.value = 0; mute.connect(this.ctx.destination);
    this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination);
    this.resetAnalysis();
    this.chunks = 0; this.zeroChunks = 0; this.lastChunkAt = 0; this.mode = 'worklet';
    try {
      await this.ctx.audioWorklet.addModule(workletUrl);
      const node = new AudioWorkletNode(this.ctx, 'gp-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      src.connect(node); node.connect(mute);
      node.port.onmessage = (ev) => this.onChunk(ev.data);
      this.node = node;
    } catch { this.useScriptProcessor(src, mute); }
    this.src = src; this.mute = mute;
    this.ready = true;
    await this.wake();
    // אם תוך שנייה וחצי לא הגיע קול מה-worklet – עוברים לשיטה הישנה
    await new Promise((r) => setTimeout(r, 1500));
    if (this.chunks === 0 && this.mode === 'worklet') { await this.wake(); await new Promise((r) => setTimeout(r, 400)); }
    if (this.chunks === 0 && this.mode === 'worklet') { try { this.src.disconnect(); } catch {} this.useScriptProcessor(this.src, this.mute); }
  }

  useScriptProcessor(src, mute) {
    this.mode = 'script';
    const sp = this.ctx.createScriptProcessor(1024, 1, 1);
    let frame = 0;
    sp.onaudioprocess = (e) => {
      const d = new Float32Array(e.inputBuffer.getChannelData(0));
      const start = Math.round(e.playbackTime * this.ctx.sampleRate) || frame;
      frame = start + d.length;
      this.onChunk({ start, data: d });
    };
    src.connect(sp); sp.connect(mute);
    this.sp = sp;
  }

  async wake() {
    if (this.ctx && this.ctx.state !== 'running') { try { await this.ctx.resume(); } catch {} }
  }

  // האם באמת מגיע קול? מחזיר מצב לאבחון
  health() {
    const now = performance.now();
    return { input: this.inputLabel, bt: this.btInput, state: this.ctx?.state, sr: this.ctx?.sampleRate, mode: this.mode, simple: this.simple, chunks: this.chunks, stale: this.ready && now - this.lastChunkAt > 1500, silent: this.chunks > 40 && this.zeroChunks / this.chunks > 0.95, level: this.level };
  }

  // הפעלה מחדש מלאה (לפעמים המיקרופון "נתקע" או מחזיר שקט)
  async restart({ simple = false } = {}) {
    try { this.stream?.getTracks().forEach((t) => t.stop()); } catch {}
    try { await this.ctx?.close(); } catch {}
    this.ready = false; this.ctx = null;
    await this.start({ simple });
  }

  resetAnalysis(opts = {}) {
    const sr = this.ctx.sampleRate;
    this.an = new Analyzer(sr, { pitch: opts.pitch ?? true });
    this.od = new OnsetDetector({ gate: this.gate || 0.006, rel: 0.3 * (this.sens || 1) });
  }
  setSensitivity(gate, sens = 1) { this.gate = gate; this.sens = sens; if (this.ctx) this.resetAnalysis(); }

  onChunk({ start, data }) {
    this.chunks++; this.lastChunkAt = performance.now();
    let z = true; for (let i = 0; i < data.length; i += 16) if (data[i] !== 0) { z = false; break; }
    if (z) this.zeroChunks++;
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

// כל נגיעה במסך מעירה את האודיו (אנדרואיד משהה אותו עד אינטראקציה)
for (const ev of ['pointerdown', 'touchend', 'click']) document.addEventListener(ev, () => engine.wake(), true);
