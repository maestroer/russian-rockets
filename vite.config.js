import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { SITE } from './src/site.js'
import { LINKS } from './src/content.js'
import { isoToday, eventsHTML, nextHTML, schoolHTML, menuHTML, reviewsHTML, faqHTML, photoCount, photoLinksHTML } from './src/render.js'

// Вписывает тексты из content.js прямо в HTML и собирает служебные файлы для поисковиков
const seo = () => {
  const { hostname, pathname } = new URL(SITE.url), ownDomain = pathname === '/'
  return {
    name: 'seo',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const today = isoToday()
        const fill = (id, body) => {
          const re = new RegExp(`(id="${id}"[^>]*>)(?=</)`)
          if (!re.test(html)) throw new Error(`index.html: нет пустого #${id}`)
          html = html.replace(re, (m) => m + body)
        }
        fill('eventList', eventsHTML(today)); fill('nextUp', nextHTML(today)); fill('schoolList', schoolHTML())
        fill('menuList', menuHTML()); fill('reviewList', reviewsHTML()); fill('faqList', faqHTML()); fill('photoCount', photoCount()); fill('photoList', photoLinksHTML())
        html = html.replace(/data-link="(\w+)"/g, (m, k) => {
          if (!LINKS[k]) throw new Error(`content.js: нет ссылки ${k}`)
          return `${m} href="${LINKS[k]}" target="_blank" rel="noopener"`
        })
        const head = [
          SITE.yandex && `<meta name="yandex-verification" content="${SITE.yandex}">`,
          SITE.google && `<meta name="google-site-verification" content="${SITE.google}">`,
          SITE.metrika && `<script>(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,'script','https://mc.yandex.ru/metrika/tag.js','ym');ym(${SITE.metrika},'init',{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true})</script>`,
        ].filter(Boolean).join('\n')
        return html.replaceAll('__SITE__', SITE.url).replace('</head>', head ? `${head}\n</head>` : '</head>')
      },
    },
    generateBundle() {
      const file = (fileName, source) => this.emitFile({ type: 'asset', fileName, source })
      file('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${SITE.url}</loc>\n    <lastmod>${isoToday()}</lastmod>\n  </url>\n</urlset>\n`)
      // robots.txt и CNAME имеют смысл только на своём домене
      if (ownDomain) {
        file('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}sitemap.xml\n`)
        file('CNAME', hostname + '\n')
      }
    },
  }
}
export default defineConfig({ plugins: [seo(), viteSingleFile()], build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 3000 } })
