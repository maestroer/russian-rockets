import * as THREE from 'three'
import { RR_PATH } from './rr-path.js'
import { SUIT } from './shapes.js'

const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export const BODY_L = 1.9
export const bodyR = (y) => {
  if (y >= 0.95) { const t = (y - 0.95) / 0.95; return 0.4 * (1 - Math.pow(t, 1.9)) }
  return 0.4 - 0.15 * Math.pow(1 - y / 0.95, 1.7)
}

// Раскраска корпуса: панель с «А» и мастью, по бокам цветная обшивка
export function bodyTexture(o) {
  const W = 2048, H = 1400
  const [c, x] = cv(W, H)
  x.fillStyle = o.shell; x.fillRect(0, 0, W, H)
  const g = x.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, o.shellHi); g.addColorStop(0.6, o.shell); g.addColorStop(1, o.shellLo)
  x.fillStyle = g; x.fillRect(0, 0, W, H)
  const Y = (y) => H * (1 - y / BODY_L)
  const half = 0.137 * W
  for (const u of [0.5, 0, 1]) {
    const cx = u * W
    const panel = (k) => {
      x.beginPath(); x.moveTo(cx - half * k, H); x.lineTo(cx - half * k, Y(1.05))
      x.quadraticCurveTo(cx - half * k, Y(1.6), cx - half * k * 0.5, Y(1.83)); x.lineTo(cx + half * k * 0.5, Y(1.83))
      x.quadraticCurveTo(cx + half * k, Y(1.6), cx + half * k, Y(1.05)); x.lineTo(cx + half * k, H); x.closePath()
    }
    panel(1.14); x.fillStyle = o.line; x.fill()
    panel(1.08); x.fillStyle = o.shellLo; x.fill()
    panel(1); x.fillStyle = o.panel; x.fill()
    // графичная тень-грань, как на вывеске
    x.save(); panel(1); x.clip()
    x.fillStyle = o.facet; x.beginPath(); x.moveTo(cx - half, H); x.lineTo(cx - half, Y(1.75)); x.lineTo(cx - half * 0.55, Y(0.95)); x.lineTo(cx - half * 0.25, H); x.fill()
    x.beginPath(); x.moveTo(cx + half, H); x.lineTo(cx + half, Y(0.75)); x.lineTo(cx + half * 0.55, H); x.globalAlpha = 0.6; x.fill()
    x.restore()
    const glyph = (y, fn) => { x.save(); x.translate(cx, Y(y)); x.scale(W / (2 * Math.PI * bodyR(y)), H / BODY_L); fn(); x.restore() }
    x.fillStyle = o.ink
    glyph(1.28, () => { x.scale(0.01, 0.01); x.font = '37px Prata'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineWidth = 0.9; x.strokeStyle = o.ink; x.fillText('A', 0, 12); x.strokeText('A', 0, 12) })
    glyph(0.86, () => { x.scale(0.0039, 0.0039); x.translate(-50, -50); x.fill(new Path2D(SUIT[o.suit])) })
  }
  x.fillStyle = o.line; x.fillRect(0, H - 14, W, 6)
  return tex(c)
}

export const NOMINALS = [
  { v: 1000, label: '1 000', base: '#ece8ea', base2: '#cfc9cf', spot: '#c3121f', spot2: '#14100f', in0: '#3a3438', in1: '#171315' },
  { v: 5000, label: '5 000', base: '#1c55dd', base2: '#1440ad', spot: '#f3f0f2', spot2: '#0a1a44', in0: '#14307c', in1: '#0a1334' },
  { v: 10000, label: '10 000', base: '#d3171d', base2: '#a80d16', spot: '#f3f0f2', spot2: '#1d0a0b', in0: '#6d0d18', in1: '#2a0c10' },
  { v: 25000, label: '25 000', base: '#161214', base2: '#0d0a0b', spot: '#c3121f', spot2: '#f3f0f2', in0: '#8a0c1a', in1: '#24100f' },
]

function face(x, S, n, back, mask) {
  const R = S / 2
  const disc = (r, f) => { x.beginPath(); x.arc(0, 0, r * R, 0, 7); x.fillStyle = f; x.fill() }
  const ring = (r, w, f) => { x.beginPath(); x.arc(0, 0, r * R, 0, 7); x.lineWidth = w * R; x.strokeStyle = f; x.stroke() }
  const foil = mask ? 'rgb(0,92,70)' : '#f4f0f2'
  const plain = 'rgb(0,118,0)'
  disc(1.2, mask ? plain : n.base)
  if (!mask) {
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * Math.PI / 4
      const wedge = (w, f, r0) => { x.beginPath(); x.arc(0, 0, R * 1.2, a - w, a + w); x.arc(0, 0, R * r0, a + w, a - w, true); x.fillStyle = f; x.fill() }
      wedge(0.21, n.spot, 0.78); wedge(0.075, n.spot2, 0.78); wedge(0.035, n.spot, 0.78)
    }
    disc(0.775, n.base2)
  }
  ring(0.775, 0.014, foil); ring(0.555, 0.012, foil)
  // надпись по кругу
  const circText = (txt, start, flip) => {
    x.font = `700 ${R * 0.092}px "Unbounded Variable"`; x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillStyle = mask ? plain : (n.v === 1000 ? '#1a1415' : '#f4f0f2')
    const r = R * 0.665, tr = R * 0.012
    const ws = [...txt].map((ch) => x.measureText(ch).width + tr), tot = ws.reduce((a, b) => a + b, 0)
    let a = start - (flip ? -1 : 1) * tot / r / 2
    ;[...txt].forEach((ch, i) => {
      const da = ws[i] / r / 2 * (flip ? -1 : 1); a += da
      x.save(); x.rotate(a); x.translate(0, flip ? r : -r); x.fillText(ch, 0, 0); x.restore(); a += da
    })
  }
  circText('РУССКИЕ РАКЕТЫ', 0, false); circText('RUSSIAN ROCKETS', 0, true)
  ;[['spade', -1], ['diamond', 1]].forEach(([s, k]) => { x.save(); x.translate(k * R * 0.665, 0); x.scale(R * 0.0011, R * 0.0011); x.translate(-50, -50); x.fillStyle = mask ? plain : (n.v === 1000 ? '#c3121f' : '#f4f0f2'); x.fill(new Path2D(SUIT[s])); x.restore() })
  if (!mask) { const g = x.createLinearGradient(R * 0.4, -R * 0.4, -R * 0.35, R * 0.4); g.addColorStop(0, n.in0); g.addColorStop(0.62, n.in1); disc(0.55, g) } else disc(0.55, 'rgb(0,84,0)')
  const rr = (cx, cy, w) => { x.save(); x.translate(cx, cy); const k = w / 1700; x.scale(k, k); x.translate(-1285, -1280); x.fillStyle = foil; x.fill(new Path2D(RR_PATH), 'evenodd'); x.restore() }
  x.fillStyle = foil; x.textAlign = 'center'; x.textBaseline = 'middle'
  if (!back) {
    rr(0, -R * 0.09, R * 0.62)
    x.font = `800 ${R * 0.125}px "Unbounded Variable"`; x.fillText(n.label, 0, R * 0.335)
  } else {
    x.font = `900 ${R * (n.label.length > 5 ? 0.2 : 0.235)}px "Unbounded Variable"`; x.fillText(n.label, 0, R * 0.01)
    ;['spade', 'heart', 'club', 'diamond'].forEach((s, i) => { x.save(); x.translate((i - 1.5) * R * 0.15, -R * 0.26); x.scale(R * 0.00115, R * 0.00115); x.translate(-50, -50); x.fill(new Path2D(SUIT[s])); x.restore() })
    rr(0, R * 0.29, R * 0.24)
  }
}
export function chipAtlas(n, S, mask = false) {
  const [c, x] = cv(S * 2, S)
  for (const b of [0, 1]) {
    x.save(); x.beginPath(); x.rect(b * S, 0, S, S); x.clip(); x.translate(S * (b + 0.5), S / 2)
    face(x, S, n, !!b, mask); x.restore()
  }
  return tex(c, !mask)
}
