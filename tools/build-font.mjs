// Шрифт RR Rockets: полный алфавит, построенный по буквам вывески.
// Девять букв вывески взяты как есть, остальные собраны из тех же деталей:
// срез «/» на концах горизонталей, полукруглые чаши, толстая вертикаль.
import opentype from 'opentype.js'
import fs from 'node:fs'
import paper from 'paper/dist/paper-core.js'

paper.setup(new paper.Size(100, 100))

const H = 250, UP = 2.8 // высота прописной 250 → 700 единиц

function make(style, t, b, k, gap) {
  const S = b * 0.74 // срез
  const W = (n) => n * k
  const glyphs = {}
  const poly = (...p) => [['M', ...p[0]], ...p.slice(1).map((q) => ['L', ...q])]
  const bar = (x0, x1, y, l = 0, r = 0, h = b) => poly([x0 + (l ? S : 0), y], [x1, y], [x1 - (r ? S : 0), y + h], [x0, y + h])
  const stem = (x, y0 = 0, y1 = H, w = t) => poly([x, y0], [x + w, y0], [x + w, y1], [x, y1])
  // диагональ: горизонтальная ширина w
  const diag = (x0, y0, x1, y1, w = t * 1.22) => poly([x0, y0], [x0 + w, y0], [x1 + w, y1], [x1, y1])
  const K = 0.5523
  // чаша: полукольцо, dir = 1 вправо, -1 влево
  const bowl = (x, y0, y1, dir = 1, rxMul = 1) => {
    const ry = (y1 - y0) / 2, cy = y0 + ry, rx = ry * rxMul * dir, iy = ry - b, ix = rx - t * 1.04 * dir
    const ok = iy > 3 && Math.abs(ix) > 3
    const o = [['M', x, y0], ['C', x + rx * K, y0, x + rx, cy - ry * K, x + rx, cy], ['C', x + rx, cy + ry * K, x + rx * K, y1, x, y1]]
    if (ok) o.push(['L', x, y1 - b], ['C', x + ix * K, y1 - b, x + ix, cy + iy * K, x + ix, cy], ['C', x + ix, cy - iy * K, x + ix * K, y0 + b, x, y0 + b])
    return o
  }
  const dot = (x, y, s = t * 0.92) => poly([x + s * 0.3, y], [x + s * 1.3, y], [x + s, y + s], [x, y + s])
  const M1 = (H - b) / 2, R = H / 2
  const add = (chars, w, ...c) => { for (const ch of chars) glyphs[ch] = { w, c } }

  // ── буквы вывески
  const E = W(290), armM = M1 - b * 0.03
  const eParts = () => [stem(0), bar(0, E, 0, 0, 1), bar(0, E - S * 0.5, armM, 0, 1), bar(0, E + S * 0.3, H - b, 0, 1)]
  const pw = W(205)
  const pTop = H * 0.74, pParts = (lat) => [bar(lat ? 0 : W(20), pw, 0, lat ? 0 : 1), bowl(pw, 0, pTop), bar(0, pw, pTop - b), stem(0, lat ? 0 : pTop - b)]
  add('Р', pw + pTop / 2, ...pParts(false)); add('P', pw + pTop / 2, ...pParts(true))
  const uw = W(350), da = t * 1.3
  add('У', uw, diag(0, 0, uw * 0.37, H * 0.68, da), diag(uw - da, 0, uw * 0.16, H, da))
  const cx = R, cr = W(190) + R * 0.3
  const cParts = () => [bowl(cx, 0, H, -1), bar(cx - 1, cx + cr, 0, 0, 1), bar(cx - 1, cx + cr, H - b, 0, 1)]
  add('СC', cx + cr, ...cParts())
  const kw = W(300), kd = t * 1.4
  const kParts = () => [stem(0), diag(kw - kd, 0, t * 0.9, H * 0.56, kd * 0.92), diag(t * 0.98 + (kw - t) * 0.16, H * 0.4, kw - kd + 8, H, kd)]
  add('КK', kw + 8, ...kParts())
  const iw = W(280)
  const iParts = () => [stem(0), stem(iw - t), diag(iw - t * 1.05, 0, t * 0.05 - t * 0.2, H, t * 1.2)]
  // И: диагональ не выходит за стойки
  const iSolid = () => [stem(0), stem(iw - t), poly([iw - t * 1.0, 0], [iw - t * 0.2, 0], [iw - t * 0.2, b * 0.6], [t * 1.0, H], [t * 0.2, H], [t * 0.2, H - b * 0.6])]
  add('И', iw, ...iSolid())
  add('ЕE', E + S * 0.3, ...eParts())
  const aw = W(372), al = t * 1.26
  const aParts = () => [diag(aw * 0.5 - al * 0.5, 0, 0, H, al), diag(aw * 0.5 - al * 0.5, 0, aw - al, H, al)]
  add('А', aw, ...aParts(), bar(aw * 0.31, aw - al * 0.7, H - b, 1)); add('A', aw, ...aParts(), bar(aw * 0.31, aw - al * 0.7, H - b, 1))
  const tw = W(300)
  add('Т', tw, bar(0, tw, 0, 1, 1), stem((tw - t) / 2)); add('T', tw, bar(0, tw, 0, 1, 1), stem((tw - t) / 2))
  const bt = H * 0.27, bwx = W(165), bwl = (x = 0) => [bar(x, x + bwx, bt), bowl(x + bwx, bt, H), bar(x, x + bwx, H - b)]
  const bWide = bwx + (H - bt) / 2
  add('Ь', bWide, stem(0), ...bwl()); add('Ы', bWide + gap * 1.6 + t, stem(0), ...bwl(), stem(bWide + gap * 1.6))
  add('Ъ', bWide + W(60), stem(W(60)), bar(0, W(62), 0, 1), ...bwl(W(60)))

  // ── остальная кириллица
  add('Б', bWide, stem(0), bar(0, bWide, 0, 0, 1), ...bwl())
  const vb = W(165), vm = H * 0.48
  add('ВB', vb + (H - vm + b) / 2 + 4, stem(0), bar(0, vb, 0), bowl(vb, 0, vm + b * 0.5), bar(0, vb, vm - b * 0.5), bowl(vb, vm - b * 0.5, H), bar(0, vb, H - b))
  add('Г', W(250), stem(0), bar(0, W(250), 0, 0, 1))
  const dw = W(320), tail = 46
  add('Д', dw, bar(0, dw, H - b), stem(0, H - b, H + tail, t * 0.8), stem(dw - t * 0.8, H - b, H + tail, t * 0.8), stem(dw - t * 1.45, 0), bar(dw * 0.33, dw - t * 1.4, 0), diag(dw * 0.33, 0, t * 0.5, H - b * 0.5, t * 1.05))
  const eDots = (w) => [dot(w * 0.22, -78, t * 0.82), dot(w * 0.56, -78, t * 0.82)]
  add('Ё', E + S * 0.3, ...eParts(), ...eDots(E))
  const zw = W(420), zc = zw / 2
  add('Ж', zw, stem(zc - t / 2), diag(zw - kd, 0, zc + t * 0.3, H * 0.56, kd * 0.9), diag(zc + t * 0.5, H * 0.42, zw - kd, H, kd), diag(0, 0, zc - t * 0.3 - kd * 0.9, H * 0.56, kd * 0.9), diag(zc - t * 0.5 - kd, H * 0.42, 0, H, kd))
  const z0 = W(150)
  const zParts = () => [bar(0, z0, 0, 1), bowl(z0, 0, vm + b * 0.5), bar(W(60), z0, vm - b * 0.5, 1), bowl(z0, vm - b * 0.5, H), bar(0, z0, H - b, 1)]
  add('З3', z0 + (H - vm + b) / 2 + 2, ...zParts())
  add('Й', iw, ...iSolid(), bar(iw * 0.26, iw * 0.78, -b * 0.62 - 38, 1, 1, b * 0.62))
  add('Л', aw * 0.94, diag(aw * 0.47 - al * 0.5, 0, 0, H, al), diag(aw * 0.47 - al * 0.5, 0, aw * 0.94 - al, H, al))
  const mw = W(350), mp = poly([0, 0], [t * 1.1, 0], [mw / 2, H * 0.52], [mw - t * 1.1, 0], [mw, 0], [mw / 2 + t * 0.55, H * 0.86], [mw / 2 - t * 0.55, H * 0.86])
  add('МM', mw, stem(0), stem(mw - t), mp)
  const hw = W(285)
  add('НH', hw, stem(0), stem(hw - t), bar(0, hw, M1))
  const ow = W(110)
  const oParts = (x = 0, w = ow) => [bowl(x + R, 0, H, -1), bar(x + R - 1, x + R + w + 1, 0), bar(x + R - 1, x + R + w + 1, H - b), bowl(x + R + w, 0, H)]
  add('ОO', H + ow, ...oParts())
  add('П', hw, stem(0), stem(hw - t), bar(0, hw, 0))
  const fw = W(380), f0 = H * 0.1, f1 = H * 0.84, fr = (f1 - f0) / 2
  add('Ф', fw, stem((fw - t) / 2, -14, H + 14), bowl(fr, f0, f1, -1), bar(fr - 1, fw - fr + 1, f0), bar(fr - 1, fw - fr + 1, f1 - b), bowl(fw - fr, f0, f1))
  const xw = W(330)
  add('ХX', xw, diag(0, 0, xw - al, H, al), diag(xw - al, 0, 0, H, al))
  add('Ц', hw + t * 0.6, stem(0), stem(hw - t), bar(0, hw + t * 0.6, H - b), stem(hw - t * 0.2, H - b, H + tail, t * 0.8))
  const ch = H * 0.6
  add('Ч', hw, stem(hw - t), bar(ch / 2, hw, ch - b), poly([0, 0], [t, 0], [t, ch * 0.45], [0, ch * 0.45]), [['M', 0, ch * 0.4], ['C', 0, ch * 0.8, ch * 0.2, ch, ch * 0.55, ch], ['L', ch * 0.55, ch - b], ['C', t + (ch * 0.55 - t) * 0.3, ch - b, t, ch * 0.62, t, ch * 0.4]])
  const sw = W(420)
  add('Ш', sw, stem(0), stem((sw - t) / 2), stem(sw - t), bar(0, sw, H - b))
  add('Щ', sw + t * 0.6, stem(0), stem((sw - t) / 2), stem(sw - t), bar(0, sw + t * 0.6, H - b), stem(sw - t * 0.2, H - b, H + tail, t * 0.8))
  add('Э', R + cr, bowl(cr, 0, H), bar(0, cr + 1, 0, 1), bar(0, cr + 1, H - b, 1), bar(cr * 0.35, cr + R - t * 0.5, M1, 1))
  const yo = t + W(50)
  add('Ю', yo + H + ow * 0.5, stem(0), bar(0, yo + t * 0.6, M1), ...oParts(yo, ow * 0.5))
  const yr = pTop / 2
  add('Я', pw + yr, stem(pw + yr - t), bar(yr, pw + yr, 0), bowl(yr, 0, pTop, -1), bar(yr, pw + yr, pTop - b), diag(pw * 0.62, pTop - b * 0.6, 0, H, al))

  // ── латиница
  const dd = W(150)
  add('D', dd + R, stem(0), bar(0, dd + 1, 0), bar(0, dd + 1, H - b), bowl(dd, 0, H))
  add('F', E, stem(0), bar(0, E, 0, 0, 1), bar(0, E - S * 0.8, M1 + b * 0.1, 0, 1))
  add('G', cx + cr, ...cParts(), stem(cx + cr - S - t, M1 + b * 0.2, H - b * 0.5), bar(cx + cr * 0.35, cx + cr - S, M1 + b * 0.2, 1))
  add('I', t, stem(0))
  add('J', W(220), stem(W(220) - t, 0, H * 0.62), [['M', W(220), H * 0.6], ['C', W(220), H * 0.88, W(190), H, W(130), H], ['L', 0, H], ['L', S, H - b], ['L', W(130), H - b], ['C', W(170), H - b, W(220) - t, H * 0.75, W(220) - t, H * 0.6]])
  add('L', W(250), stem(0), bar(0, W(250), H - b, 0, 1))
  add('N', iw, stem(0), stem(iw - t), poly([t * 0.2, 0], [t, 0], [iw - t * 0.2, H - b * 0.6], [iw - t * 0.2, H], [iw - t, H], [t * 0.2, b * 0.6]))
  add('Q', H + ow, ...oParts(), diag(R + ow * 0.4, H * 0.62, R + ow + R - al * 0.8, H + 22, al * 0.9))
  add('R', pw + pTop / 2 + 4, ...pParts(true), diag(pw * 0.45, pTop - b * 0.6, pw + pTop / 2 - al + 4, H, al))
  const sr = W(150), sh = vm + b * 0.5
  add('S', sr + sh / 2 + (H - vm + b) / 2, bowl(sh / 2, 0, sh, -1), bar(sh / 2 - 1, sr + sh / 2 + 40, 0, 0, 1), bar(sh / 2 - 1, sr + sh / 2, vm - b * 0.5), bowl(sr + sh / 2 - 1, vm - b * 0.5, H), bar(0, sr + sh / 2, H - b, 1))
  const ur = hw / 2
  const uParts = () => [stem(0, 0, H * 0.55), stem(hw - t, 0, H * 0.55), [['M', 0, H * 0.53], ['C', 0, H * 0.85, ur * 0.35, H, ur * 0.9, H], ['L', hw - ur * 0.9, H], ['C', hw - ur * 0.35, H, hw, H * 0.85, hw, H * 0.53], ['L', hw - t, H * 0.53], ['C', hw - t, H * 0.68, hw - t - ur * 0.15, H - b, hw - ur * 0.9, H - b], ['L', ur * 0.9, H - b], ['C', t + ur * 0.15, H - b, t, H * 0.68, t, H * 0.53]]]
  add('U', hw, ...uParts())
  add('V', aw * 0.94, diag(0, 0, aw * 0.47 - al * 0.5, H, al), diag(aw * 0.94 - al, 0, aw * 0.47 - al * 0.5, H, al))
  const ww = W(500)
  add('W', ww, diag(0, 0, ww * 0.27 - al / 2, H, al), diag(ww / 2 - al / 2, 0, ww * 0.27 - al / 2, H, al), diag(ww / 2 - al / 2, 0, ww * 0.73 - al / 2, H, al), diag(ww - al, 0, ww * 0.73 - al / 2, H, al))
  add('Y', uw, diag(0, 0, uw / 2 - da / 2, H * 0.6, da), diag(uw - da, 0, uw / 2 - da / 2, H * 0.6, da), stem((uw - t) / 2, H * 0.5))
  add('Z', W(290), bar(0, W(290), 0, 1), bar(0, W(290), H - b, 0, 1), diag(W(290) - al, b * 0.7, 0, H - b * 0.7, al))

  // ── цифры
  const n = W(250)
  add('0', H + W(50), ...oParts(0, W(50)))
  add('1', W(110) + t * 0.4, stem(W(110) + t * 0.4 - t), diag(W(95) - t * 0.4, 0, 0, H * 0.3, t * 0.95))
  const n2 = H * 0.56
  add('2', n, bar(0, n - n2 / 2, 0, 1), bowl(n - n2 / 2, 0, n2), bar(n * 0.42, n - n2 / 2, n2 - b), diag(n * 0.42, n2 - b, 0, H - b * 0.8, al * 0.95), bar(0, n, H - b, 0, 1))
  add('4', n + 10, stem(n - t - S, 0), diag(n * 0.5, 0, 0, H * 0.62, al * 0.95), bar(0, n + 10, H * 0.58, 0, 1))
  const f5 = H * 0.4
  add('5', W(120) + (H - f5) / 2 + 8, bar(0, W(120) + (H - f5) / 2, 0, 0, 1), stem(0, 0, f5 + b), bar(0, W(120) + 1, f5), bowl(W(120), f5, H), bar(0, W(120) + 1, H - b, 1))
  const s6 = H * 0.37, r6 = (H - s6) / 2, w6 = W(235)
  const six = () => [bowl(r6, s6, H, -1), bowl(w6 - r6 + 20, s6, H), bar(r6 - 1, w6 - r6 + 21, s6), bar(r6 - 1, w6 - r6 + 21, H - b), [['M', 0, H * 0.7], ['C', 0, H * 0.3, H * 0.2, 0, H * 0.55, 0], ['L', w6, 0], ['L', w6 - S, b], ['L', H * 0.55, b], ['C', H * 0.35, b, t, H * 0.36, t, H * 0.7]]]
  add('6', w6 + 20, ...six())
  const rot = (c, w) => c.map((p) => p.map(([op, ...v]) => [op, ...v.map((q, i) => (i % 2 ? H - q : w - q))]))
  add('9', w6 + 20, ...rot(six(), w6 + 20))
  add('7', n, bar(0, n, 0, 1), diag(n - al, b * 0.6, n * 0.22, H, al))
  const e8 = W(95), ra = (vm + b * 0.5) / 2, rb = (H - vm + b * 0.5) / 2
  add('8', rb * 2 + e8, bowl(rb, 0, vm + b * 0.5, -1), bowl(rb + e8, 0, vm + b * 0.5), bar(rb - 1, rb + e8 + 1, 0), bar(rb - 1, rb + e8 + 1, vm - b * 0.5), bowl(rb, vm - b * 0.5, H, -1), bowl(rb + e8, vm - b * 0.5, H), bar(rb - 1, rb + e8 + 1, H - b))
  void ra

  // ── знаки
  const d = t * 0.92
  add('.', d * 1.3, dot(0, H - d)); add(',', d * 1.3, dot(0, H - d), diag(d * 0.55, H - d * 0.3, 0, H + 44, d * 0.55))
  add(':', d * 1.3, dot(0, H - d), dot(0, H * 0.28)); add(';', d * 1.3, dot(0, H * 0.28), dot(0, H - d), diag(d * 0.55, H - d * 0.3, 0, H + 44, d * 0.55))
  add('-', W(130), bar(0, W(130), M1, 1, 1)); add('–', W(190), bar(0, W(190), M1, 1, 1)); add('—', W(300), bar(0, W(300), M1, 1, 1))
  add('!', d * 1.3, stem(d * 0.2, 0, H * 0.66, t), dot(0, H - d)); add('?', n, bar(0, n - n2 / 2, 0, 1), bowl(n - n2 / 2, 0, n2), stem(n * 0.4, n2 - b, H * 0.7, t), bar(n * 0.4, n - n2 / 2, n2 - b), dot(n * 0.36, H - d))
  add('/', W(190), diag(W(190) - t, 0, 0, H, t)); add('|', t, stem(0))
  add('«', W(220), diag(W(95), 60, 0, M1 + b / 2 + 4, t * .9), diag(0, M1 + b / 2 - 4, W(95), H - 45, t * .9), diag(W(95) + W(90), 60, W(90), M1 + b / 2 + 4, t * .9), diag(W(90), M1 + b / 2 - 4, W(95) + W(90), H - 45, t * .9))
  add('»', W(220), diag(0, 60, W(95), M1 + b / 2 + 4, t * .9), diag(W(95), M1 + b / 2 - 4, 0, H - 45, t * .9), diag(W(90), 60, W(95) + W(90), M1 + b / 2 + 4, t * .9), diag(W(95) + W(90), M1 + b / 2 - 4, W(90), H - 45, t * .9))
  add('(', W(110), [['M', W(110), -16], ['C', -W(35), 60, -W(35), H - 60, W(110), H + 16], ['L', W(110), H - b * 0.5], ['C', t, H - 70, t, 70, W(110), b * 0.5 ]]); add(')', W(110), [['M', 0, -16], ['C', W(145), 60, W(145), H - 60, 0, H + 16], ['L', 0, H - b * 0.5], ['C', W(110) - t, H - 70, W(110) - t, 70, 0, b * 0.5]])
  add('+', W(230), bar(0, W(230), M1), stem((W(230) - t) / 2, M1 - 85 * k, M1 + b + 85 * k)); add('=', W(210), bar(0, W(210), M1 - b, 1, 1), bar(0, W(210), M1 + b, 1, 1))
  add('×', W(190), diag(0, 60, W(190) - t, H - 40, t), diag(W(190) - t, 60, 0, H - 40, t))
  add('_', W(230), bar(0, W(230), H + 8)); add("'’", t, diag(t * 0.35, 0, 0, 80, t * 0.7)); add('"”“', t * 2.2, diag(t * 0.35, 0, 0, 80, t * 0.7), diag(t * 1.5, 0, t * 1.15, 80, t * 0.7))
  add('·•', d * 1.3, dot(0, M1 + b / 2 - d / 2)); add('→', W(320), bar(0, W(300), M1), diag(W(190), 45, W(320) - t * 1.3, M1 + b / 2 + 4, t * 1.3), diag(W(320) - t * 1.3, M1 + b / 2 - 4, W(190), H - 45, t * 1.3))
  add('№', iw + W(190), ...iSolid().slice(0, 2), poly([t * 0.2, 0], [t, 0], [iw - t * 0.2, H], [iw - t, H]), ...[bar(iw + W(40), iw + W(180), H - b, 1, 1), bowl(iw + W(85) + 10, 30, H - b - 20, -1, .75), bowl(iw + W(120), 30, H - b - 20, 1, .75)])
  add('%', W(380), diag(W(270) - t * .3, 0, W(70), H, t), bowl(58, 0, 115, -1), bowl(64, 0, 115), bowl(W(380) - 64, H - 115, H, -1), bowl(W(380) - 58, H - 115, H))
  add('₽', pw + pTop / 2, ...pParts(true), bar(-W(34), pw, pTop + b * 0.15 + 4, 0, 1, b * 0.6))
  add('@', H + W(150), ...oParts(0, W(150)), bowl(R + W(45), H * 0.3, H * 0.7, -1), bowl(R + W(95), H * 0.3, H * 0.7), bar(R + W(44), R + W(96), H * 0.3), bar(R + W(44), R + W(96), H * 0.7 - b))
  add('&', kw, ...kParts()); add('#', W(300), diag(W(95), 0, W(35), H, t * .8), diag(W(205), 0, W(145), H, t * .8), bar(0, W(300), H * 0.24, 1, 1, b * .8), bar(0, W(300), H * 0.6, 1, 1, b * .8))

  // ── сборка: у всех контуров одно направление обхода, заливка nonzero объединяет их
  const area = (p) => { const q = p.map((s) => s.slice(-2)); let a = 0; q.forEach(([x, y], i) => { const [u, v] = q[(i + 1) % q.length]; a += x * v - u * y }); return a }
  const reverse = (p) => {
    const out = [['M', ...p[p.length - 1].slice(-2)]]
    for (let i = p.length - 1; i > 0; i--) { const s = p[i], e = p[i - 1].slice(-2); out.push(s[0] === 'C' ? ['C', s[3], s[4], s[1], s[2], ...e] : ['L', ...e]) }
    return out
  }
  const bear = gap / 2
  const list = [new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: 500, path: new opentype.Path() }), new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: Math.round(125 * k * UP), path: new opentype.Path() }), new opentype.Glyph({ name: 'nbsp', unicode: 160, advanceWidth: Math.round(125 * k * UP), path: new opentype.Path() })]
  const put = (ch, g) => {
    const path = new opentype.Path(), X = (x) => Math.round((x + bear) * UP), Y = (y) => Math.round((H - y) * UP)
    // булево объединение: часть рендереров заливает наложения контуров как дыры
    let u = null
    for (let c of g.c) {
      if (area(c) < 0) c = reverse(c)
      const q = new paper.Path()
      c.forEach(([op, ...v]) => { if (op === 'M') q.moveTo(v); else if (op === 'L') q.lineTo(v); else q.cubicCurveTo(v.slice(0, 2), v.slice(2, 4), v.slice(4)) })
      q.closed = true
      u = u ? u.unite(q) : q
    }
    for (const q of u.children ?? [u]) {
      if (Math.abs(q.area) < 4) continue
      const s0 = q.firstSegment.point
      path.moveTo(X(s0.x), Y(s0.y))
      for (const cv of q.curves) {
        if (cv.isStraight()) path.lineTo(X(cv.point2.x), Y(cv.point2.y))
        else { const [a, b, d] = [cv.point1.add(cv.handle1), cv.point2.add(cv.handle2), cv.point2]; path.curveTo(X(a.x), Y(a.y), X(b.x), Y(b.y), X(d.x), Y(d.y)) }
      }
      path.close()
    }
    const code = ch.codePointAt(0)
    list.push(new opentype.Glyph({ name: 'u' + code.toString(16), unicode: code, advanceWidth: Math.round((g.w + gap) * UP), path }))
  }
  for (const ch in glyphs) {
    put(ch, glyphs[ch])
    const lo = ch.toLowerCase()
    if (lo !== ch && !glyphs[lo]) put(lo, glyphs[ch]) // строчные = прописные, как на вывеске
  }
  const font = new opentype.Font({ familyName: 'RR Rockets', styleName: style, unitsPerEm: 1000, ascender: 960, descender: -240, glyphs: list })
  fs.writeFileSync(`src/rr-rockets-${style.toLowerCase()}.otf`, Buffer.from(font.toArrayBuffer()))
  console.log(style, list.length, 'глифов')
}
make('Bold', 72, 62, 1, 32)
make('Regular', 40, 33, 0.8, 46)
