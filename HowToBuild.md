## Сборка
```bash
cd /workspace
npm install
npm run extension:package    # подготовка + упаковка
npm run extension:verify     # проверка архивов (опционально, но рекомендуется)
```

**Результат команды extension:package**:
dist/extension-builds/chrome/ — распакованная папка для Chrome
dist/extension-builds/edge/ — для Edge
dist/extension-builds/firefox/ — для Firefox (manifest адаптируется: у chrome/edge убираются background.scripts и browser_specific_settings, у firefox — background.service_worker)
dist/chat-exporter-by-tom-raz-2.1.0-{chrome,edge,firefox}.zip — готовые ZIP для загрузки в магазины

> Важно: это MV3-расширение без шага компиляции/bundler — скрипт просто копирует готовый код из extension/ и правит manifest под каждый браузер. Поэтому для локальной установки можно использовать и исходную папку extension/ напрямую, но лучше собранную dist/extension-builds/chrome (там корректный manifest).

## Установка в браузер
### Chrome (unpack):
Откройте chrome://extensions
Включите Режим разработчика (переключатель справа вверху)
Нажмите «Загрузить распакованное» и выберите dist/extension-builds/chrome

### Edge:
аналогично через edge://extensions → «Загрузить распакованное» → dist/extension-builds/edge.

### Firefox:
Временный запуск: npx web-ext run --source-dir dist/extension-builds/firefox
Постоянная установка: about:debugging#/runtime/this-firefox → «Загрузить временное дополнение» → выбрать manifest.json из dist/extension-builds/firefox (для постоянной подписанной установки нужен web-ext sign с API-ключом AMO).
ZIP-архивы (dist/*.zip) предназначены для загрузки в Chrome Web Store / Edge Add-ons / Firefox Add-ons, а не для прямой установки в браузер.
Для полной проверки перед релизом есть команда npm run check (lint + тесты + web-ext lint + упаковка + verify + сборка сайта), но для самой сборки расширения достаточно extension:package.
