import * as THREE from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { SMOKE, WORD, STAR, PX } from './shapes.js'
import { buildRockets } from './rocket.js'
import { NOMINALS, chipAtlas } from './textures.js'
import { Billboards, glowFS, smokeFS } from './billboards.js'
import { clamp, lerp, ss, easeOut, rng } from './util.js'

const FOV = 30, TAN = Math.tan(FOV * Math.PI / 360)
const NEON = { red: new THREE.Color('#ff2a10'), blue: new THREE.Color('#2f8dff'), white: new THREE.Color('#e9f4ff') }
const GLOW = { red: new THREE.Color('#e01505'), blue: new THREE.Color('#0a3cff'), white: new THREE.Color('#9fc4d8') }
const KEYS = ['blue', 'red', 'white']
const svg = new SVGLoader()
const shapesOf = (d) => svg.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${d}"/></svg>`).paths.flatMap((p) => SVGLoader.createShapes(p))

// SVG-контур → объём с фаской. map переводит точки в мир (y вниз → y вверх)
function solid(d, map, depth, bevel = 0.012, q = 10, bs = 2) {
  const tf = (pts) => pts.map((p) => new THREE.Vector2(...map(p.x, p.y)))
  const out = shapesOf(d).map((s) => {
    const e = s.extractPoints(q)
    const o = new THREE.Shape(tf(e.shape)); o.holes = e.holes.map((h) => new THREE.Path(tf(h)))
    return o
  })
  return new THREE.ExtrudeGeometry(out, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: bs, curveSegments: q })
}

// Делит треугольники на лицо (нормаль к зрителю) и торец → две группы, два draw call
function faceSide(g) {
  const p = g.attributes.position, n = g.attributes.normal, a = [], b = []
  for (let i = 0; i < p.count; i += 3) (n.getZ(i) > 0.9 && n.getZ(i + 1) > 0.9 && n.getZ(i + 2) > 0.9 ? a : b).push(i, i + 1, i + 2)
  g.clearGroups(); g.setIndex([...a, ...b])
  g.addGroup(0, a.length, 0); g.addGroup(a.length, b.length, 1)
  return g
}

// Камерный скрипт. h/w: размер, который обязан влезть в кадр; y: центр; low: съёмка снизу
const CUES = [
  { at: 0, h: 9.2, w: 7.5, y: 0.0, low: 0, hero: 1, x: 0 },
  { at: 0.1, h: 6.2, w: 7.0, y: 0.9, low: 0.6, hero: 0.35, x: -1.9 },
  { at: 0.26, h: 8.4, w: 7.2, y: 2.4, low: 1.6, hero: 0, x: -1.2 },
  { at: 0.42, h: 9.4, w: 7.2, y: 6.2, low: 1.8, hero: 0, x: 1.3 },
  { at: 0.56, h: 9.4, w: 7.2, y: 10, low: 0.8, hero: 0, x: 0.2 },
  { at: 0.7, h: 8, w: 7, y: 11, low: 0, hero: 0, x: 0 },
  { at: 1, h: 8, w: 7, y: 11, low: 0, hero: 0, x: 0 },
]
function cue(L) {
  let i = 0
  while (i < CUES.length - 2 && L > CUES[i + 1].at) i++
  const a = CUES[i], b = CUES[i + 1], t = ss(a.at, b.at, L), o = {}
  for (const k of ['h', 'w', 'y', 'low', 'hero', 'x']) o[k] = lerp(a[k], b[k], t)
  return o
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler()
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color()
const FIRE = new THREE.Color('#ff5a14')

export class Engine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas
    this.reduced = !!opts.reduced
    this.mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760
    this.state = { L: 0, S: 0, F: 0, hold: 0 } // цели от страницы
    this.s = { L: 0, S: 0, F: 0, hold: 0 } // сглаженные
    this.ptr = { x: 0, y: 0, tx: 0, ty: 0 }
    this.time = 0; this.boot = 0; this.frames = 0; this.acc = 0; this.bloomOn = true; this.p = {}
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.toneMappingExposure = 1.05
    this.pr = Math.min(devicePixelRatio || 1, this.mobile ? 1.75 : 2)
    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.Fog('#0d0707', 20, 50)
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 120)
    this.buildStudio(); this.buildBackdrop(); this.buildSign()
    this.rockets = buildRockets(); this.rockets.forEach((q) => this.scene.add(q.root))
    this.buildSmoke(); this.buildChips()
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.mobile ? 2 : 4 })
    this.composer = new EffectComposer(r, rt)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.5, 1.02)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    new ResizeObserver(() => this.resize()).observe(canvas)
    this.resize()
  }

  // тёмная студия: боковой софтбокс, полосы, неоновые контровые
  buildStudio() {
    const st = new THREE.Scene(); st.background = new THREE.Color('#050406')
    const panel = (w, h, i, p, c = '#ffffff') => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }))
      m.position.set(...p); m.lookAt(0, 0, 0); st.add(m)
    }
    panel(20, 13, 3.4, [-20, 18, 20]); panel(2.4, 32, 8, [26, 3, 10]); panel(2, 30, 6, [-27, 0, -4], '#dfe9ff')
    panel(9, 18, 5, [22, -2, -18], '#2a55ff'); panel(9, 18, 5, [-20, -4, -18], '#ff2412'); panel(26, 5, 1.6, [0, -18, 12], '#ff6a4a')
    panel(10, 4, 3, [6, 22, 8])
    this.scene.environment = new THREE.PMREMGenerator(this.renderer).fromScene(st, 0.02).texture
    this.scene.environmentIntensity = 0.85
    const key = new THREE.DirectionalLight('#fff4ee', 1.6); key.position.set(-5, 8, 9); this.scene.add(key)
    this.fire = new THREE.PointLight('#ff7a30', 0, 14, 1.6); this.scene.add(this.fire)
  }

  buildBackdrop() {
    this.bgU = { uG: { value: 0.2 }, uA: { value: 1 }, uT: { value: 0 }, uFlash: { value: 0 } }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.bgU, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `varying vec2 v; uniform float uG,uA,uT,uFlash;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 p=(v-.5)*vec2(uA,1.);
        vec3 c = vec3(.0062,.0036,.0038);
        float k = smoothstep(1.35,.0,distance(v,vec2(1.06,1.08)));
        c += vec3(.22,.006,.014)*pow(k,1.8)*uG;
        c += vec3(.016,.006,.006)*smoothstep(.9,.0,length(p))*(.4+uG*.6);
        c += vec3(.35,.12,.05)*uFlash*smoothstep(1.1,.0,length(p-vec2(0.,-.45)));
        c += (h(v*913.+uT)-.5)*.0022;
        gl_FragColor=vec4(max(c,0.),1.); }`,
    }))
    m.frustumCulled = false; m.renderOrder = -10; this.scene.add(m)
  }

  buildSign() {
    const sg = this.sign = new THREE.Group(); this.scene.add(sg)
    // объёмные буквы
    const k = 6.9 / 2479, geos = []
    WORD.forEach((r, ri) => r.letters.forEach(({ d, x }) => {
      const gy = ri ? 2.79 : 1.62, sx = ri ? 1.083 : 1
      geos.push(solid(d, (px, py) => [-3.45 + (x + px * sx) * k, -gy - py * k * sx * 0.97], 0.16, 0.008))
    }))
    this.wordMat = new THREE.MeshBasicMaterial({ color: '#ffffff' })
    sg.add(new THREE.Mesh(faceSide(mergeGeometries(geos)), [this.wordMat, new THREE.MeshStandardMaterial({ color: '#b9b4b2', roughness: 0.55, metalness: 0.1 })]))
    // кольцо
    const arc = (a0, a1) => {
      const s = new THREE.Shape(), [cx, cy] = PX(628, 378), R = 3.24, w = 0.055, f = Math.PI / 180
      s.absarc(cx, cy, R + w, a0 * f, a1 * f, false); s.absarc(cx, cy, R - w, a1 * f, a0 * f, true)
      return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 64 })
    }
    this.neons = []
    const neon = (geo, key, z, order) => {
      const a = new THREE.MeshBasicMaterial(), b = new THREE.MeshBasicMaterial()
      const m = new THREE.Mesh(faceSide(geo), [a, b]); m.position.z = z; sg.add(m); this.neons.push({ a, b, key, order })
    }
    neon(arc(86, 129), 'red', -0.2, 0); neon(arc(50, 80), 'blue', -0.2, 0.15)
    neon(mergeGeometries([arc(162, 198), arc(-18, 18)]), 'white', -0.2, 0.3)
    // звёзды
    const stars = { white: [[398, 166, 19], [449, 190, 16], [641, 115, 17], [621, 154, 15], [642, 172, 21]], red: [[457, 230, 16], [617, 334, 18], [859, 429, 19]], blue: [[830, 152, 18], [863, 167, 14], [815, 174, 11], [828, 199, 11], [810, 227, 11]] }
    Object.keys(stars).forEach((key, n) => neon(mergeGeometries(stars[key].map(([x, y, r]) => {
      const [wx, wy] = PX(x, y), q = r / 50 / 100 * 1.15
      return solid(STAR, (a, b) => [wx + (a - 50) * q, wy - (b - 50) * q], 0.08, 0.01)
    })), key, -0.15, 0.4 + 0.1 * n))
    // ореолы на стене за неоном
    this.halos = new Billboards(44, glowFS, true); this.halos.mesh.renderOrder = -2; this.scene.add(this.halos.mesh)
    const H = this.haloList = [], ring = (q, s, key, a) => H.push([-0.12 + Math.cos(q * Math.PI / 180) * 3.24, 0.42 + Math.sin(q * Math.PI / 180) * 3.24, s, key, a])
    for (const key in stars) stars[key].forEach(([x, y, r]) => H.push([...PX(x, y), r / 100 * 6, key, 0.4]))
    for (let a = 165; a < 198; a += 8) { ring(a, 1.5, 'white', 0.2); ring(180 - a, 1.5, 'white', 0.2) }
    for (const q of [95, 108, 122]) ring(q, 1.5, 'red', 0.25)
    for (const q of [56, 66, 76]) ring(q, 1.5, 'blue', 0.25)
    H.push([-2.3, -0.75, 1.9, 'blue', 0.5], [-1.1, -0.75, 2.4, 'red', 0.5], [-0.05, -0.55, 3, 'white', 0.4], [0.75, -0.75, 2.5, 'blue', 0.65], [1.95, -0.75, 2, 'red', 0.5])
  }

  buildSmoke() {
    const R = rng(7), mob = this.mobile
    this.smokeU = { uT: { value: 0 } }
    this.soft = new Billboards(mob ? 120 : 220, smokeFS, false, this.smokeU)
    this.soft.mesh.renderOrder = 2; this.scene.add(this.soft.mesh)
    this.glow = new Billboards(24, glowFS, true); this.glow.mesh.renderOrder = 4; this.scene.add(this.glow.mesh)
    // семь завитков вывески; они же «клише» для клубов в полёте
    const face = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), side = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 0.28, 0.28), side: THREE.DoubleSide })
    const cap = mob ? 90 : 150
    this.crests = SMOKE.map((s) => {
      const g = solid(s.d, (u, v) => [u / 3, -v / 3], 10, 1.4, 6, 1)
      g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), w = (b.max.x - b.min.x) / 100
      g.translate(-c.x, -c.y, -b.min.z); g.scale(0.01, 0.01, 0.01)
      const mesh = new THREE.InstancedMesh(faceSide(g), [face, side], cap)
      mesh.setColorAt(0, NEON.white); mesh.frustumCulled = false; this.scene.add(mesh)
      return { mesh, w, key: s.c, x: (370 + c.x - 640) / 100, y: (420 - 425 + c.y) / 100, i: 0, cap }
    })
    const flip = () => (R() > 0.5 ? 1 : -1), key = () => KEYS[Math.floor(R() * 3)]
    const N = mob ? 84 : 150, G = mob ? 22 : 34
    this.puffs = Array.from({ length: N }, (_, i) => ({ r: i % 4, tau: 0.135 + 0.42 * Math.pow((i + R()) / N, 0.85), life: 0.2 + R() * 0.16, ang: R() * 6.283, sp: 0.12 + R() * 0.75, z: -1.2 + R() * 2.4, s: 0.95 + R() * 0.8, seed: R() * 50, shape: [0, 2, 1, 2, 0, 5, 4, 3][Math.floor(R() * 8)], key: key(), rot: (R() - 0.5) * 0.5, flip: flip() }))
    this.ground = Array.from({ length: G }, (_, i) => ({ x: (i / (G - 1) - 0.5) * 2, tau: 0.02 + R() * 0.12, s: 0.7 + R() * 0.8, z: -0.8 + R() * 2, seed: R() * 50, y: R(), shape: Math.floor(R() * 7), key: KEYS[i % 3], flip: flip() }))
    this.jets = Array.from({ length: mob ? 20 : 36 }, (_, i) => ({ r: i % 4, ph: R(), x: R() - 0.5, z: R() - 0.5, key: key(), shape: [0, 2, 4, 0][i % 4], flip: flip(), seed: R() * 30 }))
    this.veil = Array.from({ length: mob ? 8 : 12 }, (_, i) => ({ x: (R() - 0.5) * 9, y: (R() - 0.5) * 7, z: 2 + R() * 5, s: 4 + R() * 4, t: 0.45 + R() * 0.1, seed: R() * 40, key: KEYS[i % 3] }))
    this.tint = { red: new THREE.Color('#b02a1c'), blue: new THREE.Color('#2a52c8'), white: new THREE.Color('#8d93a3') }
  }

  buildChips() {
    const h = 0.105
    // 39 × 3,3 мм с утолщением под вставку; верх и низ берут свои половины атласа
    const half = (pts, back) => {
      const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 64)
      g.rotateX(Math.PI / 2)
      const p = g.attributes.position, uv = g.attributes.uv
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i); const r = Math.hypot(x, y)
        if (r > 0.985) { x *= 0.985 / r; y *= 0.985 / r }
        uv.setXY(i, back ? 0.75 - x * 0.25 : 0.25 + x * 0.25, 0.5 + y * 0.5)
      }
      return g
    }
    const top = [[1, 0], [1, h * 0.6], [0.992, h * 0.82], [0.965, h * 0.97], [0.94, h], [0.8, h], [0.775, h], [0.765, h * 0.9], [0.56, h * 0.9], [0.55, h * 0.8], [0.0001, h * 0.8]]
    const geo = mergeGeometries([half(top, false), half(top.map(([r, y]) => [r, -y]).reverse(), true)])
    const R = rng(21), T = this.mobile ? 512 : 1024, orm = chipAtlas(NOMINALS[0], T, true)
    this.perType = this.mobile ? 10 : 13
    this.chipMeshes = NOMINALS.map((n) => {
      const mat = new THREE.MeshPhysicalMaterial({ map: chipAtlas(n, T), roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 1.1 })
      const m = new THREE.InstancedMesh(geo, mat, this.perType); m.frustumCulled = false; this.scene.add(m); return m
    })
    const N = this.perType * 4, stack = [10, 6, 1, 2]
    const order = [...Array(N).keys()].sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101))
    this.chips = Array.from({ length: N }, (_, i) => {
      const type = i % 4, j = Math.floor(i / 4), layer = [0, 1, 0, 2, 1][(i * 3 + j) % 5]
      return {
        type, j, layer, r: order[i] % 4,
        tau: j === 0 ? 0.46 + type * 0.015 : 0.23 + 0.31 * order[i] / N,
        nx: ((i * 0.618034) % 1) * 2 - 1, ny: ((i * 0.754877 + 0.13) % 1) * 2.6 - 1.3,
        z: layer === 0 ? -13 + R() * 5 : layer === 1 ? -4 + R() * 4 : 3 + R() * 2.5,
        s: layer === 0 ? 0.62 + R() * 0.3 : layer === 1 ? 0.6 + R() * 0.28 : 0.6 + R() * 0.25,
        e: [R() * 6.28, R() * 6.28, R() * 6.28], w: [(R() - 0.5) * 0.5, (R() - 0.5) * 0.55, (R() - 0.5) * 0.3],
        arc: (R() - 0.5) * 6, zArc: 1 + R() * 3, stack: j < stack[type] ? j : -1,
      }
    })
    this.labels = NOMINALS.map(() => ({ x: 0, y: 0, a: 0 }))
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight
    this.w = w; this.h = h
    this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false)
    if (this.composer) { this.composer.setPixelRatio(this.pr); this.composer.setSize(w, h) }
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    this.narrow = w / h < 1.4 || w < 1000
    this.portrait = w / h < 0.85
  }

  async ready() { await this.renderer.compileAsync(this.scene, this.camera) }

  // ── траектория ракеты: отрыв, выход на вертикаль, разгон
  ascent(i, L) { return clamp((L - 0.125 - this.rockets[i].o.delay) / 0.44) }
  pose(i, L, out) {
    const { o } = this.rockets[i], u = this.ascent(i, L), [bx, by] = o.p, k = ss(0, 0.5, u)
    out.x = bx - Math.sin(o.tilt) * 0.7 * k + (bx > 0 ? 1 : -1) * 0.35 * ss(0.3, 1, u)
    out.y = by + 25 * Math.pow(u, 2.35)
    out.z = 0.25 + Math.sin(i * 2.1) * 0.7 * k
    out.tilt = o.tilt * (1 - k * 0.94)
    out.roll = o.spin * u * u * 2
    return out
  }
  nozzle(i, L, v) {
    const p = this.pose(i, L, this.p)
    return v.set(p.x + Math.sin(p.tilt) * 1.25, p.y - Math.cos(p.tilt) * 1.25, p.z)
  }
  crest(c, x, y, z, s, key, rot, gain, flip = 1) {
    if (c.i >= c.cap || s < 0.01) return
    E.set(0, 0, rot); Q.setFromEuler(E); M.compose(V.set(x, y, z), Q, S.set(s * flip, s, s))
    c.mesh.setMatrixAt(c.i, M); c.mesh.setColorAt(c.i, C.copy(NEON[key]).multiplyScalar(key === 'white' ? gain * 0.82 : gain)); c.i++
  }

  update(dt) {
    const s = this.s, g = this.state, k = this.reduced ? 1 : 1 - Math.exp(-5.5 * dt)
    for (const q of ['L', 'S', 'F', 'hold']) s[q] += (g[q] - s[q]) * k
    this.time += dt; this.boot = this.reduced ? 1 : Math.min(this.boot + dt / 2.2, 1)
    const t = this.time, L = s.L, B = this.boot, calm = this.reduced ? 0 : 1
    const ease = 1 - Math.exp(-4 * dt)
    this.ptr.x += (this.ptr.tx - this.ptr.x) * ease; this.ptr.y += (this.ptr.ty - this.ptr.y) * ease
    const thrust = Math.max(0.16 * ss(0.5, 1, B), s.hold * 0.75, ss(0.02, 0.13, L)) * (1 - ss(0.62, 0.72, L))
    this.thrust = thrust

    // ── камера
    const c = cue(L), asp = this.camera.aspect
    const hh = this.narrow ? lerp(c.h, 11.4, c.hero) : c.h
    const cy = c.y + (this.portrait ? -1.7 : this.narrow ? -0.95 : 0) * c.hero
    const D = Math.max(hh / 2 / TAN, c.w / 2 / (TAN * asp))
    const shake = Math.max(thrust - 0.3, 0) * 0.045 * calm * (1 - ss(0.5, 0.62, L))
    const sx = Math.sin(t * 47) * shake + Math.sin(t * 83) * shake * 0.6, sy = Math.cos(t * 53) * shake
    const cx = this.narrow ? 0 : c.x
    this.camera.position.set(cx + this.ptr.x * 0.45 + sx, cy - c.low - this.ptr.y * 0.25 + sy, D)
    this.camera.lookAt(cx + sx, cy + sy, 0)
    this.camera.updateMatrixWorld()
    this.scene.fog.near = D + 3; this.scene.fog.far = D + 24
    this.scene.environmentRotation.set(this.ptr.y * 0.35, -this.ptr.x * 0.7 + L * 1.2, 0)
    this.bgU.uG.value = lerp(0.22, 1, ss(0.45, 0.8, L)); this.bgU.uA.value = asp; this.bgU.uT.value = t % 10
    this.bgU.uFlash.value = thrust * 0.28 * (1 - ss(0.14, 0.4, L)) * ss(0.1, 0.6, thrust)

    // ── вывеска: включается по одной секции
    const lit = (o) => { const a = clamp((B - o * 0.55) / 0.25); return a < 1 && a > 0 ? (Math.sin(a * 34) > 0 ? a : a * 0.25) : a }
    this.sign.visible = L < 0.6
    this.halos.begin()
    if (this.sign.visible) {
      this.neons.forEach((n, i) => {
        const p = lit(n.order) * (1 + Math.sin(t * 1.7 + i) * 0.05 * calm)
        n.a.color.copy(NEON[n.key]).multiplyScalar(0.04 + 1.5 * p); n.b.color.copy(GLOW[n.key]).multiplyScalar(0.03 + 0.5 * p)
      })
      this.wordMat.color.setScalar(0.07 + lit(0.8) * 0.95)
      this.haloList.forEach(([x, y, r, key, a], i) => this.halos.add(x, y, -0.45, r, GLOW[key], a * lit(0.15 + (i % 7) * 0.08)))
    }
    this.halos.end()

    // ── ракеты
    let fx = 0, fy = 0
    this.glow.begin()
    this.rockets.forEach((r, i) => {
      const p = this.pose(i, L, this.p), idle = (1 - ss(0, 0.2, this.ascent(i, L))) * calm
      const rise = easeOut(clamp((B - 0.1 - i * 0.07) / 0.6))
      r.root.position.set(p.x + Math.sin(t * 61 + i * 9) * shake * 0.6, p.y + Math.sin(t * 1.1 + i * 1.7) * 0.035 * idle - (1 - rise) * 0.5, p.z)
      r.root.rotation.set(this.ptr.y * 0.1, this.ptr.x * 0.16, p.tilt + Math.sin(t * 0.9 + i * 2) * 0.012 * idle)
      r.body.rotation.y = p.roll + Math.sin(t * 0.6 + i * 1.4) * 0.16 * idle
      r.root.visible = p.y < cy + 14
      r.u.uT.value = t * (calm || 0.15) + i * 3.1
      r.u.uLen.value = (1.0 + 0.2 * ss(0, 0.2, thrust) + thrust * 1.1) * (0.4 + 0.6 * rise)
      r.u.uGain.value = 0.95 + thrust * 0.3
      fx += p.x / 4; fy += (p.y - 1.4) / 4
      if (r.root.visible) {
        const tilt = p.tilt; this.nozzle(i, L, V2)
        const col = r.o.cool ? GLOW.white : FIRE
        this.glow.add(V2.x, V2.y, V2.z - 0.3, 1.6 + thrust * 2.2, col, 0.1 + thrust * 0.26)
        if (L > 0.13) this.glow.add(V2.x + Math.sin(tilt) * 0.5, V2.y - 0.6, V2.z + 0.4, 1.2 + thrust * 1.5, col, thrust * 0.2)
      }
    })
    this.glow.end()
    this.fire.position.set(fx, fy - 0.8, 2); this.fire.intensity = thrust * 30

    this.updateSmoke(t, L, s, cy, D, lit, calm)
    this.updateChips(t, L, s, cy, D, asp, calm)
  }

  // Все клубы — функция прогресса: скролл назад втягивает дым обратно
  updateSmoke(t, L, s, cy, D, lit, calm) {
    this.smokeU.uT.value = t * calm
    this.soft.begin(); this.crests.forEach((q) => (q.i = 0))
    const seen = (y) => y > cy - 9 && y < cy + 9
    if (L < 0.62) {
      const blow = ss(0.03, 0.22, L) + s.hold * 0.12
      this.crests.forEach((q, i) => {
        const p = lit(0.45 + i * 0.05), x = q.x * (1 + blow * 0.75)
        const br = 1 + Math.sin(t * 1.3 + i * 1.9) * 0.018 * calm + blow * 0.55
        this.crest(q, x, q.y - blow * 0.05 + Math.sin(t * 1.1 + i) * 0.012 * calm + (i % 2) * blow * 0.18, 0.5 + (i % 3) * 0.06 + blow * 0.5, br, q.key, 0, 0.06 + 1.25 * p)
        this.soft.add(x, q.y - 0.12, 0.25, q.w * 1.7 * br, this.tint[q.key], 0.5 * p, 0, i * 4)
      })
      this.ground.forEach((p, i) => {
        const a = clamp((L - p.tau + s.hold * 0.03) / 0.4); if (a <= 0) return
        const e = easeOut(a * 1.6), fade = 1 - ss(0.6, 1, a)
        const x = p.x * (0.7 + e * 5.2), y = -1.0 + p.y * 0.35 + e * p.y * 1.1 - Math.abs(p.x) * 0.2, z = p.z + e * 1.2, sc = p.s * (0.4 + e * 1.3)
        this.soft.add(x, y, z - 0.2, sc * 2.5, this.tint[p.key], 0.75 * fade * ss(0, 0.08, a), p.seed, p.seed)
        const q = this.crests[p.shape]
        this.crest(q, x, y + sc * 0.15, z, sc * (0.85 / q.w) * ss(0, 0.1, a) * fade, p.key, Math.sin(t * 0.8 + i) * 0.06 * calm, 1.15, p.flip)
      })
    }
    if (L > 0.1 && L < 1) {
      const al = ss(0.12, 0.17, L) * (1 - ss(0.58, 0.66, L))
      if (al > 0) for (const p of this.jets) {
        const a = (p.ph + t * 0.8) % 1
        this.nozzle(p.r, L, V2); const y = V2.y - 0.8 - a * 3.2; if (!seen(y)) continue
        const sc = (0.12 + a * 0.5) * al * (1 - ss(0.7, 1, a)), q = this.crests[p.shape]
        this.crest(q, V2.x + p.x * (0.3 + a * 1.2), y, V2.z + 0.5 + p.z, sc * (0.9 / q.w), p.key, 0, 1.2, p.flip)
        this.soft.add(V2.x + p.x * (0.3 + a), y, V2.z + p.z, sc * 2.8, this.tint[p.key], 0.5 * al, p.seed, p.seed)
      }
      for (const p of this.puffs) {
        const a = (L - p.tau) / p.life; if (a <= 0 || a >= 1) continue
        this.nozzle(p.r, p.tau, V2)
        const e = easeOut(a), open = ss(0.56, 0.74, L), x = V2.x + (V2.x + Math.cos(p.ang) * p.sp > 0 ? 1 : -1) * open * 7 + Math.cos(p.ang) * p.sp * e * 1.3 + Math.sin(t * 0.5 + p.seed) * 0.08 * calm, y = V2.y - 0.7 - e * 1.1 + Math.sin(p.ang) * e * 0.4, z = p.z * (0.3 + e)
        if (!seen(y)) continue
        const sc = p.s * (0.25 + 1.25 * e), fade = 1 - ss(0.65, 1, a), q = this.crests[p.shape]
        this.soft.add(x, y - sc * 0.1, z - 0.12, sc * 2.7, this.tint[p.key], fade, p.seed, p.seed)
        if (p.shape === 0 || p.shape === 2 || p.shape === 4) {
          // облако из трёх дуг, как внизу вывески
          const l = this.crests[0], m = this.crests[2]
          this.crest(l, x - sc * 0.62, y - sc * 0.18, z + 0.04, sc * (0.72 / l.w) * fade, p.key, 0.1, 1.0)
          this.crest(m, x + sc * 0.6, y - sc * 0.2, z + 0.06, sc * (0.66 / m.w) * fade, p.key, -0.12, 0.92, -1)
        }
        this.crest(q, x, y + sc * 0.18, z, sc * ((p.shape === 1 || p.shape === 5 ? 1.5 : 0.95) / q.w) * fade, p.key, p.rot + Math.sin(t * 0.7 + p.seed) * 0.08 * calm, 1.2, p.flip)
      }
      for (const p of this.veil) {
        const a = clamp((L - p.t + 0.1) / 0.24), w = Math.sin(a * Math.PI); if (w <= 0) continue
        this.soft.add(p.x * (1 + a * 0.5), cy + p.y + 3 - a * 5, Math.min(p.z, D * 0.45), p.s * (0.8 + a * 0.5), this.tint[p.key], 0.5 * w, p.seed + a * 0.4, p.seed)
      }
    }
    this.crests.forEach(({ mesh, i }) => { mesh.count = i; mesh.visible = i > 0; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true })
    this.soft.end()
  }

  updateChips(t, L, s, cy, D, asp, calm) {
    const show = ss(0.72, 0.86, L) * (1 - ss(0.12, 0.75, s.S)), macro = ss(0.56, 0.66, L) * (1 - ss(0.75, 0.86, L)), F = s.F
    const any = L > 0.16, hh = TAN * D, hw = hh * asp, tall = this.portrait
    this.labels.forEach((l) => (l.a = 0))
    this.chipMeshes.forEach((m) => (m.visible = any))
    if (!any) return
    for (const c of this.chips) {
      const mesh = this.chipMeshes[c.type], f = clamp((L - c.tau) / (c.j === 0 ? 0.2 : 0.3))
      if (f <= 0) { mesh.setMatrixAt(c.j, M.makeScale(0, 0, 0)); continue }
      const e = f * f * (3 - 2 * f)
      // дрейф по слоям: ближние едут быстрее
      const par = [0.34, 0.62, 1.15][c.layer], kz = (D - c.z) / D
      let ny = c.ny + s.S * par * 0.62 + Math.sin(t * 0.25 + c.e[0]) * 0.03 * calm
      ny = ((ny + 1.35) % 2.7 + 2.7) % 2.7 - 1.35
      let nx = c.nx
      if (!tall) nx = Math.sign(nx || 1) * (c.layer === 0 ? Math.abs(nx) : 0.5 + Math.abs(nx) * 0.55)
      else if (c.layer === 2) nx = Math.sign(nx || 1) * (0.82 + Math.abs(nx) * 0.3)
      if (c.j) { const q = 0.52 * Math.max(show, macro); nx = Math.sign(nx || 1) * (q + (1 - q) * Math.abs(nx)) }
      let x = nx * hw * kz, y = cy + ny * hh * kz, z = c.z, sc = c.s
      if (c.j) { const q = Math.max(show, macro); if (c.layer === 2) sc *= 1 - q; else z -= (c.layer ? 13 : 5) * q }
      const tt = t * calm
      E.set(c.e[0] + tt * c.w[0] + s.S * c.w[2] * 2, c.e[1] + tt * c.w[1] + s.S * c.w[0] * 3, c.e[2] + tt * c.w[2]); Q.setFromEuler(E)
      // витрина номиналов + макро на 25 000
      if (c.j === 0) {
        let tx, ty, ts, w = show
        if (tall) { tx = (c.type % 2 - 0.5) * hw * 0.95; ty = cy + (c.type < 2 ? 0.3 : -0.36) * hh; ts = Math.min(hw * 0.36, hh * 0.17) }
        else { tx = (c.type - 1.5) * hw * 0.44; ty = cy - hh * 0.08; ts = Math.min(hw * 0.165, hh * 0.32) }
        this.label(c.type, tx, ty - ts * 1.28, 0.6, ss(0.84, 0.92, L) * (1 - ss(0.1, 0.4, s.S)))
        let turn = 0
        if (c.type === 3) {
          w = Math.max(show, macro); turn = (1 - ss(0.56, 0.68, L)) * 4
          tx = lerp(tx, 0, macro); ty = lerp(ty, cy, macro); ts = lerp(ts, Math.min(hh * 0.62, hw * 0.72), macro)
        }
        x = lerp(x, tx, w); y = lerp(y, ty, w); z = lerp(z, 0.6, w); sc = lerp(sc, ts, w)
        E.set(Math.sin(tt * 0.7 + c.type) * 0.16 - this.ptr.y * 0.5, Math.sin(tt * 0.55 + c.type * 1.3) * 0.34 + this.ptr.x * 0.6 + turn, 0)
        Q.slerp(Q2.setFromEuler(E), w)
      }
      // стартовый стек
      if (F > 0.001) {
        const fe = ss(0, 1, F * 1.5 - (c.stack > 0 ? c.stack * 0.045 : 0))
        if (c.stack >= 0) {
          const ts = tall ? Math.min(hw * 0.2, hh * 0.11) : Math.min(hw * 0.115, hh * 0.21), gap = ts * 2.16, tilt = 1.12
          const bx = (tall ? 0 : hw * 0.46) + (c.type - 1.5) * gap, by = tall ? cy + hh * 0.34 : cy - hh * 0.3, up = c.stack * 0.215 * ts
          x = lerp(x, bx + Math.sin(c.stack * 2.3 + c.type) * ts * 0.025, fe); y = lerp(y, by + up * Math.sin(tilt), fe); z = lerp(z, 0.5 + up * Math.cos(tilt), fe); sc = lerp(sc, ts, fe)
          E.set(-tilt, 0, c.stack * 0.7 + c.type); Q.slerp(Q2.setFromEuler(E), fe)
          if (c.j === 0 && F > 0.3) this.label(c.type, bx, by - ts * 0.72, 0.9, ss(0.6, 0.95, F))
        } else sc *= 1 - fe * 0.6
      }
      // вылет из дыма
      if (e < 1) {
        this.nozzle(c.r, c.tau, V2); const b = Math.sin(e * Math.PI)
        x = lerp(V2.x, x, e) + c.arc * b * 0.4; y = lerp(V2.y - 0.5, y, e) + b; z = lerp(V2.z, z, e) + b * c.zArc
        sc *= 0.25 * ss(0, 0.2, f) + 0.75 * ss(0.1, 0.9, f)
        E.set(e * 9 + c.e[0], e * 7 * (c.arc > 0 ? 1 : -1), 0); Q.slerp(Q2.setFromEuler(E), 1 - ss(0.5, 1, e))
      }
      mesh.setMatrixAt(c.j, M.compose(V.set(x, y, z), Q, S.setScalar(sc)))
    }
    this.chipMeshes.forEach((m) => (m.instanceMatrix.needsUpdate = true))
  }
  label(i, x, y, z, a) {
    V.set(x, y, z).project(this.camera)
    const l = this.labels[i]; l.x = (V.x * 0.5 + 0.5) * this.w; l.y = (-V.y * 0.5 + 0.5) * this.h; l.a = a
  }

  render() { this.bloom.enabled = this.bloomOn; this.composer.render() }

  // качество: сначала разрешение, потом bloom
  adapt(dt) {
    if (document.hidden || dt > 0.2) { this.frames = this.acc = 0; return }
    this.frames++; this.acc += dt
    if (this.acc < 2) return
    const fps = this.frames / this.acc; this.frames = this.acc = 0
    if (fps >= 40 || this.time < 4) return
    if (this.pr > 1) { this.pr = Math.max(1, this.pr - 0.35); this.resize() }
    else if (fps < 32) this.bloomOn = false
  }
}
