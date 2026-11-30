import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bodyTexture, bodyR, BODY_L } from './textures.js'
import { PX } from './shapes.js'

const D = Math.PI / 180
export const ROCKETS = [
  { suit: 'spade', p: PX(407, 310), tilt: 31 * D, delay: 0.05, spin: 1, shell: '#1c1c20', shellHi: '#3a3b42', shellLo: '#0b0b0d', panel: '#a3a5ad', facet: '#83858e', ink: '#08080a', line: '#d9dae2', fin: '#26262b', cool: 1, flame: '#c9ccd6' },
  { suit: 'heart', p: PX(550, 252), tilt: 6.4 * D, delay: 0, spin: -1, shell: '#ee2b18', shellHi: '#ff4a2b', shellLo: '#b8120c', panel: '#efeaf6', facet: '#cfc9e2', ink: '#e1190f', line: '#ffd9cf', fin: '#ff4a22', cool: 0, flame: '#ff7a1c' },
  { suit: 'club', p: PX(697, 260), tilt: -20 * D, delay: 0.025, spin: 1, shell: '#a39581', shellHi: '#cdbfa9', shellLo: '#1a1816', panel: '#e1e3ea', facet: '#bfc2cd', ink: '#0b0b0d', line: '#f1e9dc', fin: '#b7a891', cool: 1, flame: '#dfe3ee' },
  { suit: 'diamond', p: PX(845, 310), tilt: -30 * D, delay: 0.075, spin: -1, shell: '#c90f24', shellHi: '#ec1c34', shellLo: '#7d0616', panel: '#efe6ef', facet: '#d3c4d6', ink: '#d30d22', line: '#ffc9ce', fin: '#d8122a', cool: 0, flame: '#ffa51c' },
]

const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg, Math.PI, Math.PI * 2)

function bodyGeo() {
  const pts = []
  for (let i = 0; i <= 72; i++) { const y = BODY_L * i / 72; pts.push([Math.max(bodyR(y), 0.0005), y]) }
  return lathe(pts, 72)
}
function finsGeo() {
  const s = new THREE.Shape()
  s.moveTo(0.3, 0.74); s.quadraticCurveTo(0.6, 0.62, 0.76, 0.36); s.lineTo(0.8, -0.42); s.quadraticCurveTo(0.6, -0.02, 0.26, 0.12); s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.016, bevelSegments: 2, curveSegments: 10 })
  g.translate(0, 0, -0.025)
  return mergeGeometries([0, 180, 64, 244].map((a) => { const c = g.clone(); c.rotateY((a - 32 + (a > 100 ? 0 : 0)) * D + 0 * D); return c }))
}
function nozzleGeo() {
  return mergeGeometries([
    lathe([[0.135, -0.66], [0.235, -0.78], [0.238, -0.76], [0.175, -0.34], [0.15, -0.2], [0.2, -0.17], [0.214, -0.165], [0.226, -0.12], [0.222, -0.11], [0.252, -0.02], [0.262, -0.005], [0.255, 0.02]], 56),
  ])
}

const flameVS = `
uniform float uLen; uniform float uT; varying float vH; varying float vA; varying float vW;
void main(){ vH = uv.y; vA = uv.x; float h = 1.0 - uv.y;
  float y = h * uLen; vW = y;
  float r = mix(0.2, 0.275, smoothstep(0.0,0.3,y)) * (1.0 - smoothstep(0.35,1.0,h)*0.72);
  r *= 1.0 + 0.05*sin(uT*31.0 + h*14.0) * h;
  vec3 p = vec3(position.x*r + sin(uT*17.0+h*6.0)*0.03*h, -0.44 - y, position.z*r);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`
const flameFS = `
uniform float uT; uniform float uLen; uniform float uCool; uniform float uGain; varying float vH; varying float vA; varying float vW;
float tri(float x){ return abs(fract(x)-0.5)*2.0; }
float h1(float n){ return fract(sin(n)*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float w=mod(i.x,14.0), w2=mod(i.x+1.0,14.0);
  return mix(mix(h1(w+i.y*57.0),h1(w2+i.y*57.0),f.x),mix(h1(w+(i.y+1.0)*57.0),h1(w2+(i.y+1.0)*57.0),f.x),f.y); }
void main(){
  float h = 1.0 - vH;
  // зубчатая кромка сопла
  if (vW < 0.14 + 0.2*tri(vA*6.0) ) discard;
  float st = n2(vec2(vA*14.0, vW*1.6 - uT*5.5));
  float tips = h + (tri(vA*7.0+floor(uT*9.0)*0.37)-0.5)*0.34 + (st-0.5)*0.3;
  if (tips > 0.86) discard;
  float heat = 1.0 - tips*1.05 + (st-0.5)*0.55;
  vec3 a = mix(vec3(1.0,0.07,0.02), vec3(0.22,0.23,0.26), uCool);
  vec3 b = mix(vec3(1.0,0.24,0.02), vec3(0.5,0.52,0.57), uCool);
  vec3 c = mix(vec3(1.0,0.55,0.04), vec3(0.8,0.83,0.9), uCool);
  vec3 d = mix(vec3(1.0,0.86,0.35), vec3(1.0), uCool);
  vec3 col = heat>0.82 ? d : heat>0.5 ? c : heat>0.24 ? b : a;
  gl_FragColor = vec4(col * uGain, 1.0);
}`

export function buildRockets() {
  const gBody = bodyGeo(), gFin = finsGeo(), gNoz = nozzleGeo()
  const gFlame = new THREE.CylinderGeometry(1, 1, 1, 48, 24, true)
  const chrome = new THREE.MeshPhysicalMaterial({ color: '#9a94b4', metalness: 1, roughness: 0.16 })
  const chromeDark = new THREE.MeshPhysicalMaterial({ color: '#5a5a66', metalness: 1, roughness: 0.2 })
  const chromeGold = new THREE.MeshPhysicalMaterial({ color: '#b5a68f', metalness: 1, roughness: 0.18 })
  return ROCKETS.map((o, i) => {
    const root = new THREE.Group(), body = new THREE.Group()
    root.add(body)
    const paint = new THREE.MeshPhysicalMaterial({ map: bodyTexture(o), roughness: 0.34, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12 })
    const fin = new THREE.MeshPhysicalMaterial({ color: o.fin, roughness: 0.3, metalness: o.cool ? 0.55 : 0.05, clearcoat: 1, clearcoatRoughness: 0.15 })
    body.add(new THREE.Mesh(gBody, paint), new THREE.Mesh(gFin, fin), new THREE.Mesh(gNoz, i === 0 ? chromeDark : i === 2 ? chromeGold : chrome))
    const u = { uT: { value: i * 3.1 }, uLen: { value: 1.2 }, uCool: { value: o.cool }, uGain: { value: 1.1 } }
    const flame = new THREE.Mesh(gFlame, new THREE.ShaderMaterial({ uniforms: u, vertexShader: flameVS, fragmentShader: flameFS, side: THREE.DoubleSide }))
    flame.frustumCulled = false
    body.add(flame)
    return { o, root, body, u }
  })
}
