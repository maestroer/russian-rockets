// Разметка из content.js. Используется и в браузере, и при сборке (vite.config.js вписывает её в HTML).
import { EVENTS, SCHOOL, MENU, PHOTOS, REVIEWS, FAQ } from './content.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const suit = (i) => `<svg class="suit ${i % 2 ? 'red' : 'white'}" viewBox="0 0 100 100" aria-hidden="true"><use href="#s-${['spade', 'heart', 'club', 'diamond'][i % 4]}"/></svg>`
const days = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота']
const short = (d) => `${d.slice(8)}.${d.slice(5, 7)}.${d.slice(2, 4)}`

export const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const upcoming = (today) => EVENTS.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4)

// live: в браузере сегодняшний день подписан «Сегодня», при сборке нет, иначе подпись устареет
export const eventsHTML = (today, live) => {
  const next = upcoming(today)
  return next.length
    ? next.map((e, i) => `<li>${suit(i)}<p class="day">${live && e.date === today ? 'Сегодня' : days[new Date(e.date + 'T12:00').getDay()]}, ${esc(e.time)}</p>
    <h3>${esc(e.name)} <span>${short(e.date)}</span></h3>
    <dl><div><dt>Стартовый стек</dt><dd>${esc(e.stack)}</dd></div><div><dt>Аддон</dt><dd>${esc(e.addon)}</dd></div>
    <div class="${e.school ? 'on' : ''}"><dt>Школа покера</dt><dd>${e.school ? 'будет, ' + esc(e.school) : 'не будет'}</dd></div></dl></li>`).join('')
    : '<li class="wide"><h3>Расписание следующей недели скоро появится в канале</h3></li>'
}
export const nextHTML = (today, live) => {
  const n = upcoming(today)[0]
  return n ? `<span>${live && n.date === today ? 'Сегодня' : 'Ближайшее'}</span>${esc(n.name)} ${short(n.date)}` : ''
}
export const schoolHTML = () => SCHOOL.map((c) => `<li><h3>${esc(c.name)}</h3><p class="day">${esc(c.len)}</p><p>${esc(c.text)}</p></li>`).join('')
export const menuHTML = () => MENU.map((g) => `<div><h3>${esc(g.name)}</h3><ul>${g.items.map(([n, p]) => `<li><span>${esc(n)}</span>${p ? `<b>${esc(p)}</b>` : ''}</li>`).join('')}</ul></div>`).join('')
export const reviewsHTML = () => REVIEWS.length
  ? REVIEWS.map((r) => `<blockquote><p>${esc(r.text)}</p><cite>${esc(r.name)}</cite></blockquote>`).join('')
  : '<p class="lead">Отзывы игроков собраны в карточке клуба на Яндекс Картах.</p>'
// телефон в ответе становится ссылкой и не переносится
const phone = (s) => s.replace(/\+7 \(\d{3}\) [\d-]+/g, (t) => `<a class="tel" href="tel:+${t.replace(/\D/g, '')}">${t}</a>`)
export const faqHTML = () => FAQ.map(([q, a]) => `<div><h3>${esc(q)}</h3><p>${phone(esc(a))}</p></div>`).join('')
export const photoCount = () => PHOTOS.flat().length
const row = (inner) => PHOTOS.map((r) => `<div class="row">${r.map(inner).join('')}</div>`).join('')
const link = (body) => ([f, w, h, alt]) => `<a class="${w > h ? 'land' : 'port'}" href="photos/${f}.webp" style="--r:${(w / h).toFixed(4)}">${body(f, w, h, esc(alt))}</a>`
export const photosHTML = () => row(link((f, w, h, alt) => `<img src="photos/${f}-s.webp" width="${w}" height="${h}" alt="${alt}" loading="lazy" decoding="async">`))
// при сборке: только ссылки с подписями, картинки до раскрытия блока не грузятся
export const photoLinksHTML = () => row(link((f, w, h, alt) => alt))
