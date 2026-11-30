import '@fontsource/prata/latin-400.css' // только буква «A» на ракетах
import './style.css'
import Lenis from 'lenis'
import poster from './poster.webp'
import icon from './icon.svg?inline'
import { Engine } from './engine.js'
import { wordSVG } from './shapes.js'
import { RR_PATH } from './rr-path.js'
import { LINKS, EVENTS, SCHOOL, MENU, REVIEWS, POSTS } from './content.js'
import { clamp, ss } from './util.js'

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const suit = (i) => `<svg class="suit ${i % 2 ? 'red' : 'white'}" viewBox="0 0 100 100" aria-hidden="true"><use href="#s-${['spade', 'heart', 'club', 'diamond'][i % 4]}"/></svg>`

// ── содержимое
$$('[data-word]').forEach((e) => (e.innerHTML = wordSVG()))
$$('[data-rr]').forEach((e) => (e.innerHTML = `<svg viewBox="380 520 1810 1520" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="${RR_PATH}"/></svg>`))
document.documentElement.style.setProperty('--poster', `url(${poster})`)
document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', href: icon }))
$$('[data-link]').forEach((a) => { a.href = LINKS[a.dataset.link]; a.target = '_blank'; a.rel = 'noopener' })

const now = new Date(), iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const today = iso(now), days = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота']
const next = EVENTS.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4)
const short = (d) => `${d.slice(8)}.${d.slice(5, 7)}.${d.slice(2, 4)}`
$('#eventList').innerHTML = next.length
  ? next.map((e, i) => `<li>${suit(i)}<p class="day">${e.date === today ? 'Сегодня' : days[new Date(e.date + 'T12:00').getDay()]}, ${esc(e.time)}</p>
    <h3>${esc(e.name)} <span>${short(e.date)}</span></h3>
    <dl><div><dt>Стартовый стек</dt><dd>${esc(e.stack)}</dd></div><div><dt>Аддон</dt><dd>${esc(e.addon)}</dd></div>
    <div class="${e.school ? 'on' : ''}"><dt>Школа покера</dt><dd>${e.school ? 'будет, ' + esc(e.school) : 'не будет'}</dd></div></dl></li>`).join('')
  : '<li class="wide"><h3>Расписание следующей недели скоро появится в канале</h3></li>'
if (next[0]) $('#nextUp').innerHTML = `<span>${next[0].date === today ? 'Сегодня' : 'Ближайшее'}</span>${esc(next[0].name)} ${short(next[0].date)}`
else $('#nextUp').hidden = true

$('#schoolList').innerHTML = SCHOOL.map((c) => `<li><h3>${esc(c.name)}</h3><p class="day">${esc(c.len)}</p><p>${esc(c.text)}</p></li>`).join('')
$('#menuList').innerHTML = MENU.map((g) => `<div><h3>${esc(g.name)}</h3><ul>${g.items.map(([n, p]) => `<li><span>${esc(n)}</span>${p ? `<b>${esc(p)}</b>` : ''}</li>`).join('')}</ul></div>`).join('')
$('#reviewList').innerHTML = REVIEWS.length
  ? REVIEWS.map((r) => `<blockquote><p>${esc(r.text)}</p><cite>${esc(r.name)}</cite></blockquote>`).join('')
  : '<p class="lead">Скоро здесь будут отзывы игроков клуба.</p>'

// посты канала: официальная встройка Telegram, грузится при подходе к секции
$('#posts').innerHTML = POSTS.map((n) => `<iframe data-src="${LINKS.channel}/${n}?embed=1&single=1&dark=1&userpic=false" title="Пост канала Русские ракеты" scrolling="no"></iframe>`).join('')
const frames = $$('#posts iframe')
let framesOn = false
addEventListener('message', (e) => {
  if (e.origin !== 'https://t.me') return
  try {
    const d = JSON.parse(e.data), f = frames.find((q) => q.contentWindow === e.source)
    if (f && d.event === 'resize' && d.height > 0) { f.style.height = d.height + 'px'; f.classList.add('ok') }
  } catch { /* чужое сообщение */ }
})

// ── навигация
const lenis = !reduced && matchMedia('(pointer: fine)').matches ? new Lenis({ lerp: 0.12 }) : null
const launch = $('#launch'), beats = $$('[data-beat]'), dim = $('.dim')
const launchSpan = () => launch.offsetHeight - innerHeight
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'), el = a && $(a.getAttribute('href'))
  if (!el) return
  e.preventDefault()
  const y = el === launch ? 0 : el.getBoundingClientRect().top + scrollY
  if (lenis) lenis.scrollTo(y, { duration: 1.6 })
  else scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' })
})
let engine = null
addEventListener('pointermove', (e) => {
  if (!engine || e.pointerType !== 'mouse') return
  engine.ptr.tx = e.clientX / innerWidth * 2 - 1; engine.ptr.ty = e.clientY / innerHeight * 2 - 1
}, { passive: true })

// ── кадр
const END = 0.84 // конец сцены пуска: ракеты ушли, дым рассеялся
const progress = () => ({ L: clamp((scrollY - launch.offsetTop) / launchSpan()) * END, S: Math.max(0, (scrollY - launch.offsetTop - launchSpan()) / innerHeight) })
let last = performance.now()
function frame(t) {
  requestAnimationFrame(frame)
  lenis?.raf(t)
  const dt = Math.min(Math.max(t - last, 0) / 1000, 0.25)
  last = t
  const p = progress()
  let L = p.L
  document.body.classList.toggle('past', L > 0.02)
  if (engine) {
    Object.assign(engine.state, p)
    engine.update(Math.min(dt, 0.05)); engine.render()
    if (!import.meta.env.DEV) engine.adapt(dt)
    L = engine.s.L
  }
  dim.style.opacity = ss(0.62, END, L)
  for (const b of beats) {
    const [a, c] = b.dataset.beat.split(',').map(Number), o = ss(a, c, L)
    b.style.opacity = 1 - o; b.style.visibility = o > 0.99 ? 'hidden' : 'visible'
    b.style.setProperty('--dy', `${(-o * 26).toFixed(1)}px`)
  }
  if (!framesOn && $('#channel').getBoundingClientRect().top < innerHeight * 2) { framesOn = true; frames.forEach((f) => (f.src = f.dataset.src)) }
}

async function boot() {
  const fonts = [['40px Prata', 'A'], ['700 40px "RR Rockets"', 'РУС25'], ['400 16px "RR Rockets"', 'Рус']]
  try {
    await Promise.race([Promise.all(fonts.map((f) => document.fonts.load(...f))), new Promise((r) => setTimeout(r, 4000))])
    engine = new Engine($('#gl'), { reduced })
    engine.update(0.001); await engine.ready(); engine.render()
    document.body.classList.add('live')
  } catch (err) {
    console.error(err); engine = null; document.body.classList.add('nogl')
  }
  last = performance.now()
  requestAnimationFrame(frame)
}
boot()

// Отладка: __shot(L) ставит сцену в нужный момент
if (import.meta.env.DEV) window.__shot = (L, y) => {
  const v = y ?? L / END * launchSpan()
  scrollTo(0, v); lenis?.scrollTo(v, { immediate: true, force: true })
  Object.assign(engine.state, progress())
  for (let i = 0; i < 90; i++) engine.update(0.05)
  engine.render(); return v
}
