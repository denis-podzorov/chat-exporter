# ToDoPlan — экспорт чатов Google AI Mode (`google.com/search?udm=50`)

> Дополнительная доработка: флаг «копировать размышления модели» (DeepSeek think-блоки) — отдельный план в [`ToDoPlan-ThinkBlocks.md`](ToDoPlan-ThinkBlocks.md). Там же зафиксирован P0-баг: общий селектор `.ds-markdown` экспортирует размышления как второй ответ.

## 0. Контекст

Нужно добавить поддержку чатов Google Поиска в режиме AI Mode. Пример URL:

```text
https://www.google.com/search?...&udm=50&...&q=<query>
```

Сейчас расширение поддерживает шесть адаптеров:

- `chatgpt`
- `claude`
- `gemini`
- `google-ai-mode` — **старый** адаптер для `labs.google.com/gemini`, не для `google.com/search`
- `copilot`
- `perplexity`

Ключевое отличие новой задачи: AI Mode живёт на `www.google.com/search`, то есть на том же хосте и пути, что и обычный Google Поиск. Обычные поисковые страницы поддерживать нельзя. Это влияет на:

- определение платформы (нужен query-gate по `udm=50`);
- `host_permissions` и автоматическую инъекцию виджета;
- SPA-навигацию Google;
- тексты приватности и store review.

Все команды ниже выполняются из `AIChartExporterF/`.

## 1. Решения, которые нужно зафиксировать до кода

### 1.1. Судьба старого `labs.google.com/gemini`

Проверить вручную: открывается ли `https://labs.google.com/gemini` и работает ли там AI Mode, или Google редиректит на `google.com/search?udm=50`.

- **Если labs ещё работает:** оставить его отдельным адаптером, но переименовать отображаемое имя в `Google AI Mode (Labs)`, чтобы не было двух одинаковых пунктов в настройках.
- **Если labs редиректит/устарел:** удалить старый адаптер, fixture и тест-кейс, заменив его новым `google.com/search` адаптером. Это уменьшает путаницу и количество платформ.

Рекомендуемый вариант по умолчанию: **отдельный новый адаптер** с `id: "google-search-ai-mode"`, старый labs-адаптер оставить как `Google AI Mode (Labs)` / `beta`. Если при проверке выяснится, что labs больше не нужен — удалить его отдельным коммитом.

### 1.2. Автоматический виджет или только popup

- **Рекомендуется:** автоматический виджет, как у остальных платформ. Тогда нужен host permission `https://google.com/search*` и `https://www.google.com/search*`, а виджет обязан немедленно завершаться, если `udm=50` отсутствует.
- **Альтернатива:** не запрашивать доступ к `google.com/search`, работать только через `activeTab` и toolbar popup. Это меньше пугает пользователей и проще для store review, но ломает обещание «виджет появляется автоматически на всех поддерживаемых сервисах».

План ниже исходит из рекомендуемого варианта — автоматический виджет с обязательным query-gate.

### 1.3. Статус платформы

Начать с `status: "beta"`, как у старого Google AI Mode:

- в popup уже есть beta-badge и предупреждение;
- DOM Google AI Mode нестабилен;
- после 2 недель live-проверки можно перевести в `supported`.

## 2. Этап 1. Разведка DOM (блокирующий этап)

Без реального DOM селекторы будут гаданием. Нужно открыть пример URL в Chrome под своей учётной записью, включить DevTools и зафиксировать структуру.

### 2.1. Какие сценарии снять

- [ ] Один короткий вопрос и ответ.
- [ ] Многоходовой диалог: минимум 3 вопроса и 3 ответа.
- [ ] Длинный диалог, где появляется прокрутка или подгрузка старых сообщений.
- [ ] Ответ с Markdown: заголовки, списки, ссылки, inline-code, fenced code, таблица.
- [ ] Ответ на иврите / смешанный RTL.
- [ ] Состояние streaming, когда ответ ещё печатается.
- [ ] Переход из обычного Google Поиска в AI Mode без полной перезагрузки страницы.
- [ ] Переход обратно из AI Mode в обычный поиск.

### 2.2. Что именно определить

- [ ] Корневой контейнер диалога, чтобы не захватывать шапку, боковую панель и поисковую строку.
- [ ] Контейнер одного хода пользователя.
- [ ] Контейнер одного хода AI.
- [ ] Есть ли отдельный DOM-элемент с исходным запросом пользователя, или запрос есть только в `?q=`.
- [ ] Стабильные атрибуты: `data-*`, `data-testid`, `jsname`, `aria-label`, `role`, кастомные теги.
- [ ] Есть ли Shadow DOM / кастомные элементы, требующие `deep: true`.
- [ ] Контейнер прокрутки: `window`, `documentElement` или вложенный `div` с `overflow-y: auto/scroll`.
- [ ] Как подгружаются старые сообщения: scroll, кнопка «Show more», отдельная панель истории.
- [ ] Есть ли индикатор модели (`Gemini …`) и в каком стабильном элементе.
- [ ] Формат `document.title`: содержит ли он запрос, «Google Search», «AI Mode» или мусор.
- [ ] Есть ли подписи ролей вроде «You» / «AI Mode», которые нужно вырезать из текста.
- [ ] Стабильные идентификаторы ходов для `stableTurnId` (сейчас используются `data-message-id`, `data-turn-id`, `data-testid`, `id`).

### 2.3. Артефакты этапа

- [ ] `tests/fixtures/google-search-ai-mode.html` — **анонимизированный** HTML без скриптов, реальных запросов, имён, cookie и токенов.
- [ ] `docs/GOOGLE_AI_MODE_DOM.md` — короткая записка: дата снятия DOM, браузер/версия, выбранные селекторы, почему они стабильны, какие атрибуты избегаем (хешированные классы).
- [ ] При необходимости — отдельный fixture для длинного/виртуализированного диалога.

**Критерий завершения:** на fixture извлекаются все ходы, роли не перепутаны, в текст не попадают кнопки, навигация и служебные подписи.

## 3. Этап 2. Реестр платформ и URL-gate

### 3.1. Расширить `extension/src/platforms.js`

Сейчас `select(host, pathname)` не знает про query string. Для AI Mode этого недостаточно.

- [ ] Добавить новый адаптер:

```js
{
  id: "google-search-ai-mode",
  name: "Google AI Mode",
  hosts: ["google.com/search", "www.google.com/search"],
  status: "beta",
  // deep: true — только если подтверждено на живом DOM
  user: [/* селекторы из этапа 1 */],
  assistant: [/* селекторы из этапа 1 */],
  model: [/* селекторы из этапа 1, если есть */],
  composer: [/* селекторы из этапа 1 */],
  matchQuery: { udm: "50" }
}
```

- [ ] Добавить в `select` третий параметр `search`:

```js
function select(host, pathname = "/", search = "") {
  const normalized = String(host || "").replace(/^www\./, "");
  const url = new URL(`https://${normalized}${pathname || "/"}${search}`);
  return platforms.find((platform) =>
    platform.hosts.some((candidate) => hostMatches(normalized, candidate, pathname)) &&
    matchesPlatformQuery(platform, url)
  ) || generic;
}
```

- [ ] Реализовать `matchesPlatformQuery`:
  - если у адаптера нет `matchQuery`, вернуть `true`;
  - иначе проверить каждый параметр через `url.searchParams.get(name) === value`.
- [ ] Исправить `hostMatches` для path-хостов с `www.`:
  - `select` уже срезает `www.` у фактического хоста;
  - `candidate` вида `www.google.com/search` тоже нужно нормализовать, иначе он никогда не совпадёт.
- [ ] Проверить, что `origins(platform)` даёт валидные паттерны:
  - `https://google.com/search*`
  - `https://www.google.com/search*`
- [ ] Обновить вызовы `select`:
  - `extension/src/extractor.js` — передавать `location.search`;
  - `extension/content/widget.js` — передавать `location.search`;
  - учесть, что popup не вызывает `select` напрямую: он получает `result.adapter` от extractor.

### 3.2. Новый тест `tests/platforms.test.mjs`

Добавить в `package.json` в список `npm test` (сейчас файлы перечислены вручную).

Матрица:

- [ ] `select("chatgpt.com", "/c/test")` → ChatGPT (регрессия).
- [ ] `select("www.perplexity.ai", "/search/test")` → Perplexity (регрессия, `www`).
- [ ] `select("labs.google.com", "/gemini")` → старый Google AI Mode (если оставляем).
- [ ] `select("www.google.com", "/search", "?udm=50&q=test")` → новый Google AI Mode.
- [ ] `select("google.com", "/search", "?udm=50")` → новый Google AI Mode.
- [ ] `select("www.google.com", "/search", "?q=test")` → `generic`.
- [ ] `select("www.google.com", "/search", "?udm=50&q=test")` не должен матчить старый labs-адаптер.
- [ ] `origins` нового адаптера содержит оба паттерна `.../search*`.
- [ ] `origins` остальных платформ не изменились.

## 4. Этап 3. Извлечение сообщений

### 4.1. Селекторы и роли

- [ ] Внести селекторы из `docs/GOOGLE_AI_MODE_DOM.md` в `extension/src/platforms.js`.
- [ ] Проверить, что контейнеры не вложены друг в друга: текущий `extractWithAdapter` отбрасывает вложенные совпадения, но лучше не полагаться на это.
- [ ] Если AI Mode использует Shadow DOM — включить `deep: true`; проверить производительность на большой странице.
- [ ] Если `queryAllDeep` по всей странице слишком медленный — добавить в адаптер `rootSelector` и ограничить `queryAllDeep`/`querySelectors` корнем диалога. Это изменение `extractor.js`, тестировать отдельно.

### 4.2. Исходный запрос пользователя

В AI Mode первый запрос может не иметь отдельного DOM-пузыря и существовать только в `?q=`.

- [ ] Проверить live DOM.
- [ ] Если DOM-пузыря нет, добавить в адаптер флаг `initialUserFromQuery: true`.
- [ ] В `extractor.js` после `extractWithAdapter` добавить первый user-ход из `new URL(location.href).searchParams.get("q")`, если:
  - флаг включён;
  - в извлечённых сообщениях ещё нет user-сообщения с таким же нормализованным текстом.
- [ ] Для synthetic-хода задать стабильный `turnId`, например `url:q`, чтобы full-scan не дублировал его.
- [ ] Добавить тест: fixture без user-пузыря + URL с `q` → первый ход user = декодированный запрос; повторный вызов не дублирует.

### 4.3. Заголовок, модель, подписи

- [ ] Если `document.title` равен `Google Search` или другому общему заголовку, использовать `q` как fallback title. Реализовать через адаптер (`titleFromQuery: true`) или в `run`.
- [ ] Добавить `Google AI Mode` в regex `cleanTitle`, если Google добавляет этот суффикс к заголовку.
- [ ] Добавить селекторы модели, только если есть стабильный индикатор. Иначе модель должна быть пустой строкой, а не названием платформы.
- [ ] Если в тексте есть служебные подписи «You», «AI Mode», «Google AI Mode» — расширить `normalizeMessageText` по `adapter.id`.
- [ ] Добавить тест «не подставлять название платформы как модель».

### 4.4. Полная проверка диалога

Текущий `loadAndExtract` умеет скроллить контейнер и склеивать окна. Нужно проверить, подходит ли это для Google.

- [ ] Если старые сообщения подгружаются скроллом — добавить fixture с прокручиваемым контейнером и тест `mode="full"`.
- [ ] Если есть кнопка «Show more» / «Показать ещё» — добавить в адаптер `expandSelectors`, а в `loadAndExtract` — шаг раскрытия перед/во время сбора. Псевдологика:
  - найти кнопки по селекторам;
  - кликнуть видимые;
  - дождаться `STEP_DELAY_MS`;
  - повторить до `NO_PROGRESS_LIMIT`.
- [ ] Убедиться, что отмена (`__CHAT_EXPORTER_CANCEL__`) и восстановление позиции скролла работают.
- [ ] Проверить, что streaming-ответ не обрезается: при quick-export допустимо «loaded», но full-scan не должен считать недописанный ответ полным.

## 5. Этап 4. Manifest, permissions и background

### 5.1. `extension/manifest.json`

- [ ] В `host_permissions` добавить:

```json
"https://google.com/search*",
"https://www.google.com/search*"
```

- [ ] В `web_accessible_resources[].matches` добавить **только origin**:

```json
"https://google.com/*",
"https://www.google.com/*"
```

Причина: Chromium и Яндекс.Браузер требуют в `web_accessible_resources` путь строго `/*`. Паттерн `/search*` там недопустим. Это уже проверяется тестом в `tests/manifest.test.mjs`.

- [ ] Не менять `permissions`: должны остаться `["activeTab", "scripting", "storage"]`.

### 5.2. `background.js`

Код, скорее всего, менять не нужно: он регистрирует контент-скрипты из `ChatExporterPlatforms.platforms` через `origins(platform)`. Проверить:

- [ ] при установке/старте регистрируется `chat-exporter-widget-google-search-ai-mode`;
- [ ] `matches` содержит `https://google.com/search*` и `https://www.google.com/search*`;
- [ ] старые регистрации `chat-exporter-widget-*`, которых больше нет, удаляются;
- [ ] при выключении платформы в настройках регистрация снимается.

### 5.3. Тесты

- [ ] `tests/manifest.test.mjs`: обновить точный массив `host_permissions`, проверить новые origin-паттерны и что пути WAR остаются `/*`.
- [ ] `tests/background.test.mjs`: количество регистраций 7, список id включает новый; при падении одной платформы — 6 успешных.
- [ ] `tests/popup.test.mjs`: количество `.platform-setting` = 7 (или 6, если labs удалён), новый toggle включён по умолчанию.

## 6. Этап 5. Виджет и SPA-навигация Google

Это отдельный важный риск. Сейчас `extension/content/widget.js` в начале делает:

```js
const adapter = ChatExporterPlatforms.select(location.hostname, location.pathname);
if (!adapter || adapter.id === "generic") return;
```

Если пользователь открыл обычный Google Поиск, а потом перешёл в AI Mode без перезагрузки, скрипт уже завершился и виджет не появится. Обратный переход тоже должен убирать виджет.

- [ ] Добавить в `platforms.js` helper `isPotentialHost(host, pathname)` или аналогичный, который отвечает «на этом хосте/пути вообще может быть наша платформа», без query-gate.
- [ ] Переписать bootstrap виджета:
  - если адаптер найден — монтировать как сейчас;
  - если это потенциальный хост, но адаптер `generic` — установить лёгкий route-watcher (`MutationObserver` + `popstate` + проверка `location.href`) и ждать появления AI Mode;
  - при появлении адаптера — выполнить обычный mount;
  - при уходе с AI Mode — удалить host, сбросить `global.__CHAT_EXPORTER_WIDGET__`, отключить observer.
- [ ] Убедиться, что на обычной странице Google Поиска виджет не создаёт DOM и не показывает кнопку.
- [ ] Тест в `tests/widget.test.mjs`:
  - старт на `https://www.google.com/search?q=test` → виджета нет;
  - смена URL/DOM на `...?udm=50...` → виджет появился;
  - смена обратно → виджет удалён;
  - повторная инъекция не создаёт второй host.
- [ ] Проверить, что на остальных платформах поведение не изменилось.

## 7. Этап 6. UI, i18n, иконка

- [ ] `extension/popup.html` и `extension/src/i18n.js`: обновить `noConversationBody`, чтобы список поддерживаемых сервисов соответствовал реальности. Если остаются оба Google-адаптера — указать `Google AI Mode` и `Google AI Mode (Labs)`.
- [ ] `extension/_locales/en/messages.json` и `extension/_locales/he/messages.json`: синхронизировать тексты.
- [ ] Если нужен отдельный значок — добавить `extension/platforms/google-search-ai-mode.png` (и `-dark`, если используется тёмная тема) или переиспользовать `platforms/google-ai-mode.png`. Обновить `scripts/generate-platform-icons.mjs` и проверку иконок в `tests/manifest.test.mjs`.
- [ ] Проверить, что beta-badge и warning отображаются для `status: "beta"`.

## 8. Этап 7. Документация, приватность и store copy

Так как доступ к `google.com/search` — это новый host permission, документация обязана объяснить, что расширение инжектится на страницы поиска, но работает только в AI Mode.

### 8.1. README и сайт

- [ ] `README.md`:
  - таблица Supported platforms: добавить Google AI Mode;
  - исправить неточность: сейчас в тексте «seven listed AI-chat services», а в таблице пять. Сделать единый актуальный список.
- [ ] `app/page.tsx`:
  - карточки платформ (сейчас шесть), тексты `Six supported...` / `six listed...` / `six explicitly listed...`;
  - если добавляется отдельный labs-адаптер — обновить количество и список.
- [ ] `app/privacy/page.tsx` (EN + HE):
  - «five explicitly listed AI-chat services» → актуальное число/формулировка;
  - в списке доменов добавить Google Search AI Mode;
  - явно написать: «на google.com/search виджет работает только при `udm=50`; на обычных результатах поиска доступ не используется».
- [ ] `tests/rendered-html.test.mjs`: обновить ожидаемый список платформ, количество, version и privacy-формулировки.

### 8.2. Privacy / store / release docs

- [ ] `PRIVACY.md`: список доменов и раздел Permissions; добавить `google.com/search`, объяснить query-gate и отсутствие сетевых запросов.
- [ ] `docs/STORE_SUBMISSION_2.0.md` (или новый `STORE_SUBMISSION_2.1.md`):
  - Supported services;
  - reviewer notes (как открыть AI Mode, что виджет не появляется на обычном поиске);
  - Host/site access justification;
  - количество service toggles;
  - Hebrew copy.
- [ ] `docs/STORE_LISTING.md`, `docs/TEST_MATRIX.md`, `docs/RELEASE_CHECKLIST.md`, `docs/chat-exporter-2.0-uat.md` — обновить списки и чек-листы.
- [ ] `scripts/release-readiness.mjs`: обновить hardcoded `expectedVersion`, проверки store copy, privacy и rendered HTML (там есть regex на «five explicitly listed…»).
- [ ] `scripts/prepare-store-kit.mjs`: если переименовывается `STORE_SUBMISSION_2.0.md` — обновить путь.
- [ ] `CHANGELOG.md`: запись о новой платформе и host permission.

### 8.3. Версия

Рекомендуется `2.1.0` (новая функциональность, не hotfix). Обновить все места, где версия захардкожена:

- [ ] `package.json`
- [ ] `package-lock.json` (обе записи верхнего уровня)
- [ ] `extension/manifest.json`
- [ ] `scripts/release-readiness.mjs` (`expectedVersion`)
- [ ] `tests/manifest.test.mjs`
- [ ] `README.md` (badge и текст)
- [ ] `app/page.tsx` и `app/privacy/page.tsx`
- [ ] `docs/STORE_SUBMISSION_2.0.md` / `docs/RELEASE_CHECKLIST.md`
- [ ] `docs/STORE_LISTING.md`
- [ ] `CHANGELOG.md`
- [ ] `grep -rn "2\\.0\\.1"` — пройти по всем оставшимся вхождениям.

## 9. Тест-план

### 9.1. Автоматические тесты

- [ ] `node --test tests/platforms.test.mjs` — новый URL-gate и регрессии `select`.
- [ ] `node --test tests/extractor.test.mjs` — новый fixture, роли, title/model, Hebrew, initial query, full scan.
- [ ] `node --test tests/background.test.mjs` — 7 регистраций и cleanup.
- [ ] `node --test tests/popup.test.mjs` — 7 настроек, новый toggle.
- [ ] `node --test tests/widget.test.mjs` — mount / no-mount / SPA transition.
- [ ] `node --test tests/manifest.test.mjs` — host permissions и WAR path.
- [ ] `node --test tests/rendered-html.test.mjs` — сайт и privacy.
- [ ] `npm test` — весь набор.
- [ ] `npm run extension:lint` — Firefox lint без warnings.
- [ ] `npm run check` — полный релизный gate.

### 9.2. Ручная проверка в браузерах

Проверить в Chrome, Edge, Яндекс.Браузере (Chromium) и, если AI Mode доступен, Firefox:

- [ ] Загрузить unpacked из `dist/extension-builds/chrome` (после `npm run extension:package`).
- [ ] Открыть пример AI Mode URL — виджет появляется рядом с полем ввода/в доступном месте.
- [ ] Открыть обычный Google Поиск (`?q=...` без `udm=50`) — виджета нет, popup показывает «unsupported».
- [ ] Перейти из обычного поиска в AI Mode без перезагрузки — виджет появляется.
- [ ] Перейти обратно — виджет исчезает.
- [ ] Quick export: экспортируются только загруженные сообщения, роли верные, нет шапки/кнопок.
- [ ] Full scan: Complete/Partial/Loaded отражают реальность; отмена восстанавливает скролл.
- [ ] Markdown: заголовки, списки, ссылки, code, таблицы.
- [ ] Plain text: Markdown-разметка удалена.
- [ ] Hebrew/RTL: текст и UI не ломаются.
- [ ] Метаданные: title, model, date, URL — только при включённых опциях.
- [ ] Длинный диалог: ZIP > 10 MiB, части и SHA-256.
- [ ] Настройки: выключение Google AI Mode убирает виджет после sync.
- [ ] DevTools → Network: расширение не делает собственных запросов (кроме самой страницы Google).
- [ ] `chrome://extensions` / `yandex://extensions`: нет ошибок manifest и service worker.

## 10. Критерии готовности

- [ ] На `google.com/search?udm=50` работает автоматический виджет и toolbar popup.
- [ ] На обычном Google Поиске расширение не показывает виджет и не экспортирует результаты поиска.
- [ ] Первый пользовательский запрос не теряется и не дублируется.
- [ ] Full scan корректно определяет Complete/Partial/Loaded, отмена работает.
- [ ] Все существующие платформы работают без регрессий.
- [ ] `npm run check` проходит полностью.
- [ ] Manifest: `permissions` не расширены; host access ограничен `/search*`; WAR только origin `/*`.
- [ ] Privacy/store copy честно описывают доступ к Google Search и query-gate.
- [ ] Нет `fetch`, `eval`, `innerHTML`, remote code и аналитики.
- [ ] Версия синхронизирована во всех файлах; release readiness PASS.

## 11. Риски и меры

| Риск | Мера |
| --- | --- |
| Google часто меняет DOM | 2–3 fallback-селектора на роль, fixture, `docs/GOOGLE_AI_MODE_DOM.md`, статус beta, live-мониторинг |
| Google Search — SPA | route-watcher и тесты перехода обычный поиск ↔ AI Mode |
| Слишком широкий доступ к `google.com/search` | path-scoped host permission, ранний выход без `udm=50`, честный privacy/store текст |
| Долгий `queryAllDeep` на большой странице | `rootSelector`/scoped traversal, замер до релиза |
| Нет DOM-пузыря первого запроса | synthetic user-turn из `?q=` с защитой от дубля |
| Старые сообщения не подгружаются скроллом | adapter hook для «Show more» или отдельный сценарий full scan |
| Streaming обрезает ответ | не считать недописанный ответ полным; тест на streaming |
| Два Google-пункта в настройках | переименовать labs в `Google AI Mode (Labs)` или удалить устаревший адаптер |
| Другие ccTLD (`google.co.il` и т.п.) | в этой задаче поддержать `google.com`/`www.google.com`; ccTLD — отдельный follow-up |
| Новый host permission требует re-consent | отразить в release notes и store submission |

## 12. Рекомендуемый порядок коммитов

1. `docs: capture Google AI Mode DOM notes and anonymized fixture`
2. `feat(platforms): add google search AI Mode adapter and URL gate`
3. `feat(extractor): support initial query and full scan for Google AI Mode`
4. `feat(widget): handle Google Search SPA navigation`
5. `feat(manifest): add path-scoped Google Search host access`
6. `test: cover Google AI Mode adapter, widget and manifest`
7. `docs: update privacy, store copy and platform lists`
8. `chore(release): bump to 2.1.0 and verify package`

## 13. Открытые вопросы

- [ ] Оставляем ли `labs.google.com/gemini` или удаляем как устаревший?
- [ ] Нужен ли автоматический виджет на Google Search, или достаточно popup через `activeTab`?
- [ ] Поддерживаем ли только `google.com`, или нужны ccTLD вроде `google.co.il`?
- [ ] Есть ли у Google AI Mode стабильный индикатор модели, который можно показывать?
- [ ] Нужен ли отдельный store screenshot с Google AI Mode?
