# ToDoPlan — флаг «копировать размышления модели» (reasoning / think-блоки)

## 0. Контекст

DeepSeek уже подключён как платформа (beta). По снятому DOM видно две сущности внутри одного ответа:

- блок размышлений модели: контейнер `.ds-think-content` (внутри — собственный `.ds-markdown`);
- сам ответ: `.ds-markdown.ds-assistant-message-main-content`.

Проблема текущего адаптера (`extension/src/platforms.js`): селектор ответа — общий `.ds-markdown`, поэтому он захватывает **и размышления, и ответ**. На одну реплику получается два assistant-сообщения: сначала «thinking», потом настоящий ответ. Это P0-баг, его нужно закрыть до появления флага, иначе флаг будет включать/выключать не то.

Цель доработки: отдельная настройка ВКЛ/ОТКЛ «Размышления модели», которая управляет попаданием think-блоков в экспорт (Markdown, TXT, копирование, ZIP), в счётчики сообщений и в UI виджета/попапа.

Все команды ниже выполняются из `AIChartExporterF/`.

Структура DOM (только теги и классы, без реального текста переписки):

```text
<div class="… ds-think-content …">
  <div class="…"></div>              <!-- иконка/спиннер -->
  <div class="…"></div>              <!-- служебная обёртка -->
  <div class="ds-markdown">
    <p class="ds-markdown-paragraph"><span>…</span></p>
  </div>
</div>
<div class="ds-markdown ds-assistant-message-main-content">
  <p class="ds-markdown-paragraph"><span>…</span></p>
</div>
```

## 1. Решения, которые нужно зафиксировать до кода

### 1.1. Отдельная роль `reasoning`

Размышления — не ответ. Вводим третью роль `reasoning` в модели сообщения:

```js
{ role: "reasoning" | "user" | "assistant", text, turnId }
```

Почему не «assistant с пометкой»:

- фильтрация в `format.js` становится однозначной;
- счётчики в popup/виджете честные (иначе «AI responses: 2» на один ответ);
- заголовок блока в экспорте и подписи в i18n не конфликтуют с ответом;
- `mergeMessageWindows` уже сравнивает роль в `messageSignature`, дополнительных полей не нужно.

### 1.2. Значение по умолчанию — ВЫКЛ

Рекомендуется `includeReasoning: false`:

- think-блоки — черновик модели, часто длиннее ответа и может содержать чувствительные рассуждения;
- экспорт по умолчанию остаётся компактным;
- пользователь включает флаг осознанно.

Настройку хранить в том же `settingsV2`; отсутствие ключа = `false` (`storedSettings.includeReasoning === true`), миграция не нужна.

### 1.3. Где фильтровать

Извлекать reasoning **всегда**, а фильтровать при сборке контента и при подсчёте:

- `extractor.js` возвращает полный набор, включая `reasoning`;
- `format.js` включает блок только при `includeReasoning`;
- popup/виджет считают и показывают reasoning отдельным счётчиком, скрытым/нулевым при выключенном флаге.

Альтернатива «не извлекать вовсе» дешевле по CPU, но тогда UI не может показать «доступно N блоков размышлений», а включение флага без повторного сканирования невозможно. Не рекомендуется.

### 1.4. Оформление в экспорте

- Markdown: отдельный блок с локализованным заголовком (`### Размышления модели` / `### Model reasoning`) и цитатой (`> `), чтобы визуально не смешивалось с ответом.
- TXT: строка-префикс `[Размышления модели]` и текст с отступом.
- Заголовок берётся из i18n, а не хардкодится в `format.js`.
- Reasoning-блоки не нумеруются как ответы и не влияют на `assistant`-счётчики.

### 1.5. Область первой итерации

DeepSeek. ChatGPT / Gemini / Claude добавляются отдельными этапами **только после съёмки живого DOM** и с fixture на каждую платформу. В `generic`-адаптере reasoning не угадываем.

## 2. Этап 0 (P0). Починить селекторы DeepSeek

- [ ] В `extension/src/platforms.js` сузить ответ:
  - `assistant: ['.ds-assistant-message-main-content', '.ds-message .ds-assistant-message-main-content']`
- [ ] Проверить, что размышления не матчатся как ответ. До введения роли `reasoning` они просто не должны попадать в экспорт.
- [ ] Проверить, что `.fbb737a4` (user) не находится внутри `.ds-think-content`.
- [ ] Обновить `tests/fixtures/deepseek.html`: добавить реплику с think-блоком (анонимизированный синтетический текст, не реальная переписка).
- [ ] Тест: reasoning-реплика даёт ровно `["user", "assistant"]`, причём `assistant` не содержит текст размышлений.
- [ ] Регрессия: реплика без think-блока по-прежнему даёт два сообщения.
- [ ] Проверить на живом DeepSeek: в экспорте больше нет двух ответов на один вопрос.

**Критерий завершения:** think-блок больше не попадает в ответ, даже если пользователь ничего не включал.

## 3. Этап 1. Модель данных и извлечение

### 3.1. Адаптеры

- [ ] Добавить в структуру адаптера поле `reasoning: []` (по умолчанию пусто).
- [ ] DeepSeek:

```js
reasoning: ['.ds-think-content', '.ds-think-content .ds-markdown']
```

- [ ] Учесть фильтр вложенности в `extractWithAdapter`: `.ds-think-content` и его `.ds-markdown` — вложенные элементы, внешний выигрывает. Выбрать один уровень осознанно (рекомендуется внешний `.ds-think-content`: сохраняет структуру и не теряет текст, если markdown-рендерер меняется).

### 3.2. `extension/src/extractor.js`

- [ ] В `extractWithAdapter` добавить третий набор: `reasoningElements = querySelectors(adapter.reasoning, adapter.deep)` и тег `{ role: "reasoning", element }`.
- [ ] Порядок: существующая сортировка по `compareDocumentPosition` уже даст «reasoning → assistant», так как think-блок идёт первым.
- [ ] `normalizeMessageText`: при необходимости вырезать служебные подписи («Thought for …», «Размышления») — только по факту live DOM.
- [ ] `stripElement` / `stableTurnId` не менять.
- [ ] `mergeMessageWindows`: проверить, что `sameTurn` корректно склеивает окна с reasoning (роль входит в `messageSignature`). Добавить тест на два окна с think-блоками.
- [ ] `loadAndExtract`: reasoning не должен влиять на `snapshotKey` деструктивно; при streaming think-блок растёт — это нормально для quick, но не считать такой экспорт `complete` при full scan.
- [ ] `run()`: ничего не фильтровать; вернуть reasoning в `messages` и добавить агрегат `counts: { user, assistant, reasoning }` (или считать в format/popup — выбрать одно и применить везде).

### 3.3. Развёрнутые/свёрнутые think-блоки

DeepSeek показывает в свёрнутом виде «Thought for N seconds». Текст может отсутствовать в DOM до раскрытия.

- [ ] Проверить live: есть ли markdown-содержимое у свёрнутого блока.
- [ ] Если нет — добавить в адаптер `expandSelectors` (например, кнопка внутри `.ds-think-content`) и шаг раскрытия перед сбором в `loadAndExtract` (тот же паттерн, что описан для «Show more» в `ToDoPlan.md`, раздел 4.4).
- [ ] Тест: свёрнутый fixture-блок либо раскрывается, либо явно не даёт текста и не ломает экспорт.

## 4. Этап 2. Настройки и UI

### 4.1. Хранение

- [ ] `extension/background.js`: `DEFAULT_SETTINGS.includeReasoning = false`.
- [ ] `loadSettings`: `includeReasoning: storedSettings.includeReasoning === true`.
- [ ] popup и widget читают/пишут тот же ключ, никаких отдельных storage-ключей.

### 4.2. Popup

- [ ] `extension/popup.html`:
  - в панели экспорта рядом с `include-user` / `include-assistant` — `include-reasoning` («Размышления модели»);
  - в настройках — `setting-include-reasoning`;
  - отдельный счётчик `reasoning-count`.
- [ ] `extension/popup.js`: чтение/запись, `exportOptions()` → `includeReasoning`.
- [ ] Высота popup жёстко 560px: проверить, что новая строка не создаёт обрезанный скролл; тест на фиксированную высоту уже есть — не ломать.

### 4.3. Виджет

- [ ] `extension/content/widget.js`: чекбокс в `.ce-options`, `includeReasoning` в `loadSettings` и `currentOptions()`.
- [ ] Счётчик/строка статуса: показывать reasoning только когда он извлечён и включён.
- [ ] Проверить, что панель не прыгает по высоте при включении флага.

### 4.4. Тексты

- [ ] `extension/src/i18n.js`: `reasoningMessages`, `reasoningHint`, заголовок блока для экспорта (EN + HE).
- [ ] `extension/_locales/en/messages.json`, `extension/_locales/he/messages.json` — синхронизировать (правило репозитория).
- [ ] Формулировка честная: «Черновик рассуждений модели. Может быть длинным и содержать лишнее».

## 5. Этап 3. Формат и архив

- [ ] `extension/src/format.js`:
  - фильтр ролей: `includeUser`, `includeAssistant`, `includeReasoning`;
  - reasoning-блок рендерится отдельно, с i18n-заголовком;
  - Markdown: заголовок + blockquote; TXT: префикс и отступ;
  - метаданные: добавить счётчик reasoning (и общий total считать по фактически включённым сообщениям);
  - пустой выбор (все три флага выключены) должен вести себя как сейчас при пустом выборе ролей (`empty_selection`).
- [ ] `extension/src/archive.js`: проверить, что разбиение >10 MiB считает reasoning как обычное сообщение и не режет блок посередине; обновить `manifest.json` в ZIP (counts).
- [ ] Имя файла и заголовок не зависят от флага.
- [ ] Тесты формата: reasoning OFF → текста нет; ON → есть, Markdown и TXT; иврит/RTL; счётчики.

## 6. Этап 4. Другие платформы (после DeepSeek)

Не добавлять селекторы «на глазок». Для каждой платформы: снять DOM, анонимизировать, fixture, тест.

- [ ] ChatGPT: блок reasoning/thinking у o-серии и «Thought for …».
- [ ] Gemini: `model-thoughts` / аналогичный кастомный элемент (проверить `deep: true`).
- [ ] Claude: extended thinking.
- [ ] Copilot / Perplexity: проверить, есть ли публичный reasoning-блок; если нет — оставить `reasoning: []`.
- [ ] Для каждой платформы проверить, что reasoning не попадает в `assistant` (та же ошибка, что была у DeepSeek).

## 7. Этап 5. Тесты

- [ ] `tests/extractor.test.mjs`:
  - DeepSeek fixture с think-блоком → роли `["user", "reasoning", "assistant"]`;
  - текст `assistant` не содержит reasoning;
  - без think-блока → `["user", "assistant"]`;
  - full scan: два окна с reasoning склеиваются без дублей;
  - свёрнутый think-блок не ломает экспорт.
- [ ] `tests/format.test.mjs`:
  - `includeReasoning: false` → reasoning отсутствует в MD и TXT;
  - `true` → присутствует, отдельным блоком, локализация EN/HE;
  - счётчики и метаданные корректны;
  - все флаги выключены → `empty_selection`.
- [ ] `tests/popup.test.mjs`: новый чекбокс, значение по умолчанию `false`, сохранение в `settingsV2`, высота 560px не нарушена.
- [ ] `tests/widget.test.mjs`: чекбокс в панели, `currentOptions()` передаёт флаг, повторная инъекция не дублирует UI.
- [ ] `tests/archive.test.mjs`: ZIP с reasoning сохраняет порядок и не режет блок.
- [ ] `npm test`, `npm run extension:lint`, `npm run check`.

## 8. Этап 6. Документация, приватность, версия

- [ ] `README.md`: возможность «опционально включать размышления модели»; отметить, что по умолчанию выключено.
- [ ] `CHANGELOG.md`: запись про reasoning-флаг (вместе с DeepSeek).
- [ ] `docs/TEST_MATRIX.md`: сценарии reasoning для DeepSeek.
- [ ] `docs/STORE_SUBMISSION_2.0.md`: пояснить ревьюеру, что reasoning — локальный контент, выключен по умолчанию, сетевых запросов нет.
- [ ] `PRIVACY.md` / `app/privacy/page.tsx`: reasoning обрабатывается локально, как и остальной контент; настройка хранится в `settingsV2`.
- [ ] Версия: `2.1.0` (вместе с DeepSeek host permission). Обновить `package.json`, `package-lock.json`, `extension/manifest.json`, `scripts/release-readiness.mjs`, `tests/manifest.test.mjs`, сайт, README, docs, `CHANGELOG.md`; `grep -rn "2\\.0\\.1"`.
- [ ] `npm run check` — полный gate, release readiness PASS.

## 9. Ручной тест-план (DeepSeek)

- [ ] Модель с размышлениями: задать вопрос, дождаться think-блока и ответа.
- [ ] Флаг ВЫКЛ: в экспорте нет размышлений, ответ ровно один, счётчик AI responses = 1.
- [ ] Флаг ВКЛ: размышления отдельным блоком перед ответом, читаемый Markdown, нет служебных подписей.
- [ ] Переключение флага без перезагрузки страницы: popup и виджет, значения синхронны.
- [ ] Перезагрузка браузера: значение сохранилось.
- [ ] Свёрнутый think-блок («Thought for N seconds») — текст либо извлекается после раскрытия, либо блок честно отсутствует.
- [ ] Streaming: экспорт во время печати не падает; full scan не помечает недописанный ответ как Complete.
- [ ] Очень длинные размышления: ZIP > 10 MiB, части и SHA-256, блок не разрезан.
- [ ] Иврит/RTL и смешанный текст внутри reasoning.
- [ ] Полный скан длинного диалога: порядок user → reasoning → assistant сохраняется на всех ходах.
- [ ] Chrome, Edge, Яндекс.Браузер; Firefox — если DeepSeek доступен.

## 10. Риски и меры

| Риск | Мера |
| --- | --- |
| Общий `.ds-markdown` снова смешает reasoning и ответ | узкий селектор ответа + тест «assistant не содержит reasoning» |
| Хешированные классы DeepSeek меняются | 2–3 fallback-селектора, fixture, документирование DOM, статус beta |
| Свёрнутый think-блок не содержит текста | проверка live DOM, `expandSelectors` и шаг раскрытия |
| Размышления сильно увеличивают экспорт | флаг по умолчанию OFF, ZIP-разбиение, счётчик размера в UI |
| Приватность: reasoning содержит черновики | явная подпись, OFF по умолчанию, локальная обработка |
| Дубли при full scan | роль в `messageSignature`, тест на два окна |
| Popup 560px ломается новой строкой | проверка высоты и тест |
| Другие платформы получат ложные срабатывания | не добавлять селекторы без live DOM и fixture |

## 11. Рекомендуемый порядок коммитов

1. `fix(deepseek): narrow assistant selector so thinking is not exported as an answer`
2. `feat(extractor): add reasoning role and DeepSeek think-block selector`
3. `feat(settings): add includeReasoning flag with default off`
4. `feat(format): render optional reasoning blocks in Markdown and text`
5. `feat(ui): expose reasoning toggle in popup and widget`
6. `test: cover reasoning extraction, formatting and settings`
7. `docs: describe reasoning export and privacy`
8. `chore(release): bump to 2.1.0 and verify package`

## 12. Открытые вопросы

- [ ] По умолчанию OFF (рекомендуется) или ON для DeepSeek?
- [ ] Показывать reasoning отдельным счётчиком или только внутри «AI responses»?
- [ ] Формат блока: заголовок + blockquote (рекомендуется) или `<details>` в Markdown?
- [ ] Нужны ли ChatGPT/Gemini/Claude reasoning в этой же итерации или отдельным релизом?
- [ ] Раскрывать ли свёрнутые think-блоки автоматически при полном сканировании?
- [ ] Считать ли reasoning частью «completeness» (влияет ли недогруженный think-блок на Partial)?
