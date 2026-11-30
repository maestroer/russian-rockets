import '@fontsource/prata/cyrillic-400.css'
import '@fontsource/prata/latin-400.css'
import '@fontsource-variable/golos-text'
import '@fontsource-variable/unbounded'
import './style.css'
import Lenis from 'lenis'
import poster from './poster.webp'
import { Engine } from './engine.js'
import { Rumble } from './sound.js'
import { wordSVG } from './shapes.js'
import { RR_PATH } from './rr-path.js'
import { clamp, ss } from './util.js'

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
$$('[data-word]').forEach((e) => (e.innerHTML = wordSVG()))
$$('[data-rr]').forEach((e) => (e.innerHTML = `<svg viewBox="380 520 1810 1520" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="${RR_PATH}"/></svg>`))
document.documentElement.style.setProperty('--poster', `url(${poster})`)

const launch = $('#launch'), stackSec = $('#stack'), labels = $$('.tag'), beats = $$('[data-beat]'), hold = $('#hold')
const rumble = new Rumble()
let sound = false, engine = null, lenis = null
if (!reduced && matchMedia('(pointer: fine)').matches) lenis = new Lenis({ lerp: 0.12 })

// ── навигация
function go(y, dur = 1.2) {
  if (lenis) return lenis.scrollTo(y, { duration: dur, easing: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2) })
  if (reduced) return scrollTo(0, y)
  const y0 = scrollY, t0 = performance.now()
  let stop = false
  for (const e of ['touchstart', 'wheel', 'keydown']) addEventListener(e, () => { stop = true }, { once: true, passive: true })
  const st = () => { const p = clamp((performance.now() - t0) / dur / 1000); if (stop) return; scrollTo(0, y0 + (y - y0) * ss(0, 1, p)); if (p < 1) requestAnimationFrame(st) }
  st()
}
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const launchSpan = () => launch.offsetHeight - innerHeight
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'), el = a && $(a.getAttribute('href'))
  if (!el) return
  e.preventDefault()
  go(el === launch ? 0 : topOf(el) + (el === stackSec ? innerHeight * 0.3 : 0), 1.6)
})

// ── удержание: зажигание → пуск
let holding = false, hv = 0, fired = false
const fire = () => { fired = true; holding = false; go(topOf(launch) + launchSpan() * 0.97, 9) }
const setSound = (on) => { sound = on; if (on) rumble.start(); $('#snd').setAttribute('aria-pressed', on); $('#snd').textContent = on ? 'Звук включён' : 'Звук выключен' }
const down = () => { holding = true; fired = false; if (!rumble.ctx) setSound(true) }
const up = () => { holding = false }
hold.addEventListener('pointerdown', (e) => { e.preventDefault(); hold.focus({ preventScroll: true }); down() })
for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, up)
hold.addEventListener('contextmenu', (e) => e.preventDefault())
hold.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) down() } })
hold.addEventListener('keyup', up)
$('#snd').addEventListener('click', () => setSound(!sound))
addEventListener('pointermove', (e) => {
  if (!engine || e.pointerType !== 'mouse') return
  engine.ptr.tx = e.clientX / innerWidth * 2 - 1; engine.ptr.ty = e.clientY / innerHeight * 2 - 1
}, { passive: true })

// ── заявка
const form = $('#join')
form.addEventListener('submit', async (e) => {
  e.preventDefault()
  const f = new FormData(form)
  const txt = `Здравствуйте! Хочу сыграть: ${f.get('format')}. Имя: ${f.get('name')}. Telegram: ${f.get('tg')}.`
  $('#joinOut').hidden = false; $('#joinText').textContent = txt
  try {
    await navigator.clipboard.writeText(txt)
    $('#joinMsg').textContent = 'Заявка скопирована. Отправьте её администратору клуба в Telegram.'
  } catch {
    $('#joinMsg').textContent = 'Скопируйте текст и отправьте администратору клуба в Telegram.'
    getSelection().selectAllChildren($('#joinText'))
  }
})

// ── кадр
let last = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  lenis?.raf(now)
  const dt = Math.min(Math.max(now - last, 0) / 1000, 0.25)
  last = now
  if (holding && !fired) { hv = Math.min(1, hv + dt / 1.3); if (hv >= 1) fire() } else hv = Math.max(0, hv - dt * 1.4)
  hold.style.setProperty('--p', hv)
  const vh = innerHeight, span = launchSpan(), L = clamp((scrollY - launch.offsetTop) / span)
  const sr = stackSec.getBoundingClientRect()
  const F = (1 - ss(0.1, 0.8, sr.top / vh)) * ss(0.35, 0.95, sr.bottom / vh)
  document.body.classList.toggle('past', L > 0.02)
  let sl = L
  if (engine) {
    Object.assign(engine.state, { L, S: Math.max(0, (scrollY - launch.offsetTop - span) / vh), F, hold: hv })
    engine.update(Math.min(dt, 0.05)); engine.render(); if (!import.meta.env.DEV) engine.adapt(dt)
    sl = engine.s.L
    rumble.set(Math.max(0, engine.thrust - 0.1), sound && !document.hidden)
    engine.labels.forEach((l, i) => { labels[i].style.opacity = l.a; labels[i].style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-50%,0)` })
  }
  // тексты ведёт прогресс скролла, а не IntersectionObserver
  for (const b of beats) {
    const [a, c, d, f] = b.dataset.beat.split(',').map(Number)
    const i = a < 0 ? 1 : ss(a, c, sl), o = f > 1 ? 0 : ss(d, f, sl)
    b.style.opacity = i * (1 - o); b.style.visibility = i * (1 - o) < 0.01 ? 'hidden' : 'visible'
    b.style.setProperty('--dy', `${((1 - i) * 26 - o * 26).toFixed(1)}px`)
  }
}

async function boot() {
  const fonts = [['40px Prata', 'A'], ['700 40px "Unbounded Variable"', 'РУСRSN01'], ['900 40px "Unbounded Variable"', '25 000']]
  try {
    await Promise.race([Promise.all(fonts.map((f) => document.fonts.load(...f))), new Promise((r) => setTimeout(r, 4000))])
    engine = new Engine($('#gl'), { reduced })
    window.__rr = engine
    engine.update(0.001); await engine.ready(); engine.render()
    document.body.classList.add('live')
  } catch (err) {
    console.error(err); engine = null; document.body.classList.add('nogl')
  }
  last = performance.now()
  requestAnimationFrame(frame)
}
boot()

// Отладка: __shot(L) ставит сцену в нужный момент пуска и прокручивает симуляцию
if (import.meta.env.DEV) window.__shot = (L, y) => {
  const v = y ?? L * launchSpan(); lenis?.stop(); lenis?.start(); window.scrollTo(0, v); lenis?.scrollTo(v, { immediate: true, force: true })
  const vh = innerHeight, sr = stackSec.getBoundingClientRect(), span = launchSpan()
  Object.assign(engine.state, { L: clamp(v / span), S: Math.max(0, (v - span) / vh), F: (1 - ss(0.1, 0.8, sr.top / vh)) * ss(0.35, 0.95, sr.bottom / vh) })
  for (let i = 0; i < 90; i++) engine.update(0.05)
  engine.render(); return v
}
