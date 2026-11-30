// Гул двигателей: отфильтрованный шум, без аудиофайлов
export class Rumble {
  start() {
    if (this.ctx) { this.ctx.resume(); return }
    const A = window.AudioContext || window.webkitAudioContext
    if (!A) return
    const c = this.ctx = new A(), len = c.sampleRate * 3, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0)
    let v = 0
    for (let i = 0; i < len; i++) { v = (v + (Math.random() * 2 - 1) * 0.03) / 1.02; d[i] = v * 4 }
    const src = c.createBufferSource(); src.buffer = b; src.loop = true
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 120
    this.gain = c.createGain(); this.gain.gain.value = 0
    src.connect(this.lp).connect(this.gain).connect(c.destination); src.start()
  }
  set(x, on) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.gain.gain.setTargetAtTime(on ? x * x * 0.5 : 0, t, 0.12)
    this.lp.frequency.setTargetAtTime(90 + x * 900, t, 0.2)
  }
}
