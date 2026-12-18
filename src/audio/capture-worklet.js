// מעביר את דגימות המיקרופון לחוט הראשי בבלוקים של 1024, עם מספר הדגימה המדויק
class Capture extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(1024); this.n = 0; this.start = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        if (this.n === 0) this.start = currentFrame + i;
        this.buf[this.n++] = ch[i];
        if (this.n === 1024) {
          this.port.postMessage({ start: this.start, data: this.buf }, [this.buf.buffer]);
          this.buf = new Float32Array(1024); this.n = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('gp-capture', Capture);
