import * as THREE from 'three'

const VS = `
attribute vec3 iPos; attribute vec4 iCol; attribute vec3 iPar; varying vec2 vUv; varying vec4 vCol; varying float vSeed;
void main(){ vUv = position.xy; vCol = iCol; vSeed = iPar.z;
  vec4 mv = modelViewMatrix * vec4(iPos,1.0); float c=cos(iPar.y), s=sin(iPar.y);
  mv.xy += mat2(c,-s,s,c) * position.xy * iPar.x; gl_Position = projectionMatrix * mv; }`
export const glowFS = `varying vec2 vUv; varying vec4 vCol;
void main(){ float d = length(vUv)*2.0; float a = pow(max(0.0,1.0-d),2.2); gl_FragColor = vec4(vCol.rgb*vCol.a*a, 1.0); }`
export const smokeFS = `varying vec2 vUv; varying vec4 vCol; varying float vSeed; uniform float uT;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=vUv*2.0; float d=length(p); if(d>1.) discard;
  float f = n(p*1.7+vSeed)*.55+n(p*3.6+vSeed*2.+uT*.12)*.3+n(p*7.5-vSeed)*.15;
  float a = smoothstep(.95,.35,d + (f-.5)*.7) * smoothstep(1.,.8,d);
  float lit = .35 + .9*smoothstep(-.7,.8,p.y+(f-.5)*1.4);
  gl_FragColor = vec4(vCol.rgb*lit*(.55+f), a*vCol.a); }`

export class Billboards {
  constructor(n, fs, additive, uniforms = {}) {
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry()
    g.index = q.index; g.setAttribute('position', q.attributes.position)
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)
    this.par = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)
    g.setAttribute('iPos', this.pos); g.setAttribute('iCol', this.col); g.setAttribute('iPar', this.par)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, transparent: true, depthWrite: false, uniforms, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }))
    this.mesh.frustumCulled = false
    this.n = n; this.i = 0
  }
  begin() { this.i = 0 }
  add(x, y, z, s, c, a, rot = 0, seed = 0) {
    if (this.i >= this.n || a <= 0.002) return
    const i = this.i++
    this.pos.setXYZ(i, x, y, z); this.col.setXYZW(i, c.r, c.g, c.b, a); this.par.setXYZ(i, s, rot, seed)
  }
  end() {
    this.mesh.geometry.instanceCount = this.i
    this.pos.needsUpdate = this.col.needsUpdate = this.par.needsUpdate = true
    this.mesh.visible = this.i > 0
  }
}
