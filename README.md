# Русские Ракеты

Сайт покерного клуба: процедурное 3D на three.js, сцену ведёт скролл.

- `npm i` и `npm run dev`: разработка на http://localhost:5199
- `npm run build`: `dist/index.html` одним файлом и папки `dist/photos`, `dist/video`
- Тексты, расписание, меню, отзывы, вопросы и ответы: `src/content.js`
- `bash tools/publish.sh`: сборка и публикация в `gh-pages`
- Адрес сайта, коды Вебмастера и Метрики: `src/site.js`. Тексты при сборке вписываются в HTML, `sitemap.xml` собирается сам
- Фотографии клуба: файлы в `public/photos`, порядок и описания в `src/content.js`
- Шрифт вывески собирается командой `node tools/build-font.mjs`
