# Русские ракеты

Сайт покерного клуба: процедурное 3D на three.js, сцену ведёт скролл.

- `npm i` и `npm run dev`: разработка на http://localhost:5199
- `npm run build`: один файл `dist/index.html`
- Тексты, расписание, меню, отзывы: `src/content.js`
- `bash tools/publish.sh`: сборка и публикация в `gh-pages`
- Шрифт вывески собирается командой `node tools/build-font.mjs`
