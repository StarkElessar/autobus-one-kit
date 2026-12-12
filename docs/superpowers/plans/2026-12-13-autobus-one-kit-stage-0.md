# autobus-one-kit, этап 0 «Основа»: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** публичный пакет `@stark/autobus-one-kit` с одной кнопкой, который ставится в BackOffice по git-тегу, меняет вид одним файлом темы и проверяется тестами, снимками и стендом сверки.

**Architecture:** один пакет, исходники без сборки: потребитель сам компилирует TSX и SCSS Modules. Вид задают CSS-переменные `--autobus-*` (`tokens.css` с формулами и отдельный файл темы). Storybook служит каталогом и источником сценариев для тестов; отдельный пробный потребитель повторяет установку через npm.

**Tech Stack:** React 19, TypeScript 6, Vite 8, SCSS Modules (`sass-embedded`), Storybook 11, Vitest 5 (Node и Chromium через Playwright), ESLint 10, Stylelint 17, pnpm 11, GitHub Actions.

**Spec:** [2026-12-12-autobus-one-kit-umbrella-design.md](../specs/2026-12-12-autobus-one-kit-umbrella-design.md), разделы 4–9, 11 и «Приёмка этапа 0» в разделе 10.

## Global Constraints

- Имя пакета `@stark/autobus-one-kit`, лицензия MIT, правообладатель в `LICENSE`: `StarkElessar`.
- `peerDependencies`: только `react` и `react-dom` (`^19.0.0`). Рантайм-зависимость этапа одна: `classnames`.
- В `package.json` нет пакетов Kendo и Telerik, нет скриптов `prepare` и `postinstall`.
- Корневого импорта нет, экспорт по компонентам. `sideEffects: ["**/*.css", "**/*.scss"]`.
- Код компилируется TypeScript 5.9 и 6.0, использует только `lib: ES2021` и DOM, без `enum` и `namespace`.
- Один класс в одном файле, имена файлов в kebab-case. Классы в JSX через `import cn from 'classnames'`.
- В `src/` импорты своих файлов без расширения: у потребителей нет `allowImportingTsExtensions`. В `scripts/`, `stand/` и `tests/consumer/check.ts`, которые запускает Node, расширение `.ts` обязательно, TSX там не импортируется.
- За пределы своей папки импорт через алиасы из `imports` в `package.json`: `#components/<имя>`, `#styles/…`, `#storybook/…`. Внутри папки компонента `./`.
- Отступы: табы в TS и JSON, 4 пробела в CSS и SCSS (так настроены конфиги линтеров).
- Классы в стилях в kebab-case, в компонентах в camelCase. Вложенность везде, `&` только там, где без него меняется смысл, `&-suffix` запрещён. Сначала свои декларации правила, потом вложенные правила.
- Свойства в стилях не переопределяются: вариант задаёт локальные переменные, состояния описаны один раз, их условия не пересекаются. Образец: `button.module.scss`.
- Компонент объявляется через `function`, пропсы в столбик. Наборы строковых значений лежат в константном объекте с типом того же имени, в своём файле.
- В стилях компонентов только токены: никаких литералов цвета, радиуса, отступа, высоты, размера шрифта. Размеры в токенах в `px`.
- Встроенный язык один, ru. Доступность сверх клавиатуры и фокуса не входит.
- Репозиторий публичный: нет имён людей, внутренних адресов, названий страниц, DTO, снимков реальных экранов, файлов и ключей Kendo. Данные в историях вымышленные.
- **Порядок работы (решил владелец):** маленькими шагами, по одному компоненту. Сначала код, владелец его читает, затем тесты, владелец читает их. После каждого шага остановка. Падающий тест при этом всё равно пишется и запускается раньше кода, на вычитку код и тесты отдаются по отдельности.
- Коммит только после вычитки, в ветку `stage-0`.
- Создание публичного репозитория в аккаунте владельца, тег и черновой PR в BackOffice владелец разрешил 2026-12-13. Отправляется только вычитанный код.

## Review Focus

1. Dev-сервер потребителя: пакет не собран, а `classnames` в формате CommonJS. Страница должна открыться и в dev, а не только после сборки (задача 8).
2. Язык с регионом (`en-US`) при словаре с ключом `en`: ожидается английский текст, а не русский (задача 5).
3. Пустая строка вместо перевода в словаре: ожидается русский текст, а не пустое место (задача 5).
4. Подставляемое значение содержит `{total}` или `$&`: выводится как есть, повторной подстановки нет (задача 5).
5. Корневой шрифт страницы 12px или 16px: размеры кнопки одинаковы (задача 3).

## Что уже проверено до плана

Пробный пакет во временной папке дал факты, на которых стоит план:

| Факт | Следствие |
|---|---|
| `npm install` и `npm ci` ставят `github:`-зависимость без SSH-ключей и без `git` в системе. npm 12 требует `allow-git=root` в `.npmrc` | Подключение исходниками годится, запасной вариант с `dist` пока не нужен |
| `optimizeDeps.exclude` для кита ломает dev: `classnames` не отдаёт `default`. Без него dev и сборка работают | Потребителю нужна одна настройка Vite: `css.modules.localsConvention: 'camelCase'` |
| npm 12 (12.0.2 и 12.2.3) отказывается менять тег git-зависимости при `allow-git=root`. С `npm install --allow-git=all …` меняет, последующий `npm ci` работает с `root` | Команду обновления кита записываем в README и проверяем в задаче 8 |
| React в сборке один и без `resolve.dedupe` | `dedupe` не требуем |
| `noPropertyAccessFromIndexSignature` запрещает `styles.rootButton` | Этот флаг в ките выключен |
| Два проекта Vitest с Chromium падают без своего имени у `instances` | Имя задаётся явно |
| Кнопка BackOffice при корневом шрифте 12px имеет высоту 29px | Значения темы `classic` ниже сняты с неё. Высоту владелец округлил до 30px |

## Карта файлов

| Путь | За что отвечает |
|---|---|
| `package.json`, `tsconfig.json`, `eslint.config.js`, `stylelint.config.js`, `vitest.config.ts`, `pnpm-workspace.yaml` | Настройки пакета. `pnpm-workspace.yaml` хранит только `allowBuilds` |
| `src/styles/tokens.css`, `src/styles/themes/classic.css` | Формулы и нейтральные значения; нынешний вид |
| `src/components/button/`, `src/components/icon/`, `src/components/kit-provider/` | Публичные компоненты этапа |
| `src/icons/` | Данные иконок, файл на иконку |
| `src/messages/` | Русские тексты, типы словаря, перевод без React |
| `src/internal/` | Контекст кита и `useTranslate`, наружу не экспортируются |
| `.storybook/` | Настройка, переключатель тем, проверочная тема |
| `docs/behavior/` | Реестр поведения |
| `tests/` | Проверки репозитория, снимки, пробный потребитель |
| `stand/` | Локальный стенд сверки с темой |
| `scripts/` | Загрузка npm-пакета, импорт иконок |
| `.github/workflows/` | CI, публикация Storybook, обновление снимков |

Папка `stories/screens/` появится вместе с первым целым экраном.

---

### Task 1: Каркас пакета и правила стилей

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `eslint.config.js`, `stylelint.config.js`, `vitest.config.ts`, `.nvmrc`, `LICENSE`, `NOTICE`, `README.md`
- Modify: `.gitignore`
- Test: `tests/stylelint-rules.test.ts`

**Interfaces:**
- Produces: скрипты `lint`, `typecheck`, `test`, `check`; проект Vitest `unit` (Node, файлы `{src,scripts,stand,tests}/**/*.test.ts`).

- [ ] **Step 1: Подготовить репозиторий.** E-mail для коммитов выбрал владелец, он записан в `git config user.email` этого репозитория. Собственный git у папки уже есть, коммитов нет: `git branch -M master`. В `.gitignore`: `.idea`, `node_modules`, `dist`, `storybook-static`, `coverage`, `*.log`, `.DS_Store`, `.env`, `.env.*`, `.npmrc`, `*.pem`, `*.key`, `stand/.reference`, `.vitest-attachments`, `**/__screenshots__/**/*-darwin.png`, `**/__screenshots__/**/*-win32.png`.

- [ ] **Step 2: Создать `package.json`**

```json
{
	"name": "@stark/autobus-one-kit",
	"version": "0.0.0",
	"description": "React UI-кит: исходники без сборки, темы на CSS-переменных",
	"license": "MIT",
	"repository": { "type": "git", "url": "git+https://github.com/StarkElessar/autobus-one-kit.git" },
	"type": "module",
	"files": ["src", "NOTICE", "!src/**/*.stories.tsx", "!src/**/*.test.ts", "!src/**/*.test.tsx"],
	"sideEffects": ["**/*.css", "**/*.scss"],
	"exports": {
		"./tokens.css": "./src/styles/tokens.css",
		"./themes/*.css": "./src/styles/themes/*.css",
		"./icons": "./src/icons/index.ts",
		"./package.json": "./package.json",
		"./*": "./src/components/*/index.ts"
	},
	"scripts": {
		"lint": "eslint . --max-warnings 0 && stylelint \"{src,.storybook,stand}/**/*.{css,scss}\" --max-warnings 0 --allow-empty-input",
		"typecheck": "tsc --noEmit",
		"test": "vitest run --project unit",
		"check": "pnpm lint && pnpm typecheck && pnpm test"
	},
	"packageManager": "pnpm@11.12.0"
}
```

Зависимости: `pnpm add classnames@^2.5.1`; peer `react`, `react-dom` `^19.0.0` (и точные 19.3.1 в dev). Dev: `typescript@6.0.3`, `vite@8.4.2`, `@vitejs/plugin-react@6.3.1`, `vitest@5.1.2`, `sass-embedded@1.109.0`, `@types/react@19.3.3`, `@types/react-dom@19.3.0`, `@types/node@^24`, `eslint@^10`, `eslint-plugin-react-hooks@7.1.1`, `globals@^17`, `stylelint@^17.16.0`, `github:StarkElessar/stark-eslint-config#v0.2.0`, `github:StarkElessar/stark-stylelint-config#v0.1.0`. В `pnpm-workspace.yaml` ключ `allowBuilds`: `esbuild: true`, `'@parcel/watcher': false`.

- [ ] **Step 3: Настроить `tsconfig.json`.** `target: ES2022`, `lib: ["ES2021", "DOM", "DOM.Iterable"]`, `module: ESNext`, `moduleResolution: bundler`, `jsx: react-jsx`, `types: ["vite/client", "node"]`, `noEmit`, `skipLibCheck`, `strict`, `allowImportingTsExtensions`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `isolatedModules`, `erasableSyntaxOnly`. `include`: `src`, `.storybook/**/*` (без маски TypeScript пропускает папку с точкой), `scripts`, `stand`, `tests`, `*.config.ts`; `exclude`: `tests/consumer/template`.

- [ ] **Step 4: Настроить ESLint.** Порядок: `globalIgnores(['storybook-static/**', 'stand/.reference/**', 'tests/consumer/template/**'])`, `...stark`, браузерные глобалы для `**/*.{ts,tsx}`, `...typeChecked`, `parserOptions.projectService` с `tsconfigRootDir: import.meta.dirname`, `reactHooks.configs.flat.recommended` для `**/*.{ts,tsx}`.

- [ ] **Step 5: Написать падающий тест `tests/stylelint-rules.test.ts`.** Каждый случай прогоняется через `stylelint.lint({ code, codeFilename: 'src/components/sample/sample.module.scss' })`, сравниваются имена сработавших правил.

```ts
test.each([
	['.badName { display: flex; }', 'selector-class-pattern'],
	['.root { color: #fff; }', 'color-no-hex'],
	['.root { color: red; }', 'color-named'],
	['.root { color: rgb(0 0 0); }', 'function-disallowed-list'],
	['.root { padding: 4px; }', 'declaration-property-unit-disallowed-list'],
	['.root { border-radius: 4px; }', 'declaration-property-unit-disallowed-list'],
	['.root { font-size: 12px; }', 'declaration-property-unit-disallowed-list'],
	['.root { block-size: 29px; }', 'declaration-property-unit-disallowed-list'],
	['.root { display: flex; &-suffix { display: none; } }', 'scss/selector-no-union-class-name']
])('запрещено: %s', async (code, rule) => {
	expect(await lintRules(code)).toContain(rule);
});

test('токены и вложенность разрешены', async () => {
	const code = '.root-button {\n    color: var(--autobus-color-text);\n\n    &:hover {\n        color: var(--autobus-color-primary);\n    }\n}\n';
	expect(await lintRules(code)).toEqual([]);
});
```

- [ ] **Step 6: Убедиться, что тест падает.** Run: `pnpm test`. Expected: FAIL, у Stylelint нет конфигурации.

- [ ] **Step 7: Создать `stylelint.config.js`.** `extends: ['@stark/stylelint-config']`; для всех файлов `selector-class-pattern: '^[a-z][a-z0-9]*(-[a-z0-9]+)*$'` и `scss/selector-no-union-class-name: true`. Для `src/components/**/*.scss` и `src/internal/**/*.scss`: `color-no-hex`, `color-named: 'never'`, `function-disallowed-list` на `rgb, rgba, hsl, hsla, hwb, lab, lch, oklab, oklch, color`, а `declaration-property-unit-disallowed-list` запрещает `px, rem, em` у свойств `/^(padding|margin|gap|row-gap|column-gap|inset|font-size|border-radius|border-.*-radius|(min-|max-)?(height|block-size))/`.

- [ ] **Step 8: Написать `NOTICE` и `README.md`.** `NOTICE`: значения темы взяты из `@progress/kendo-theme-bootstrap` 14.5.0, иконки из `@progress/kendo-svg-icons` 4.12.0, правообладатель Progress Software Corporation, лицензия Apache-2.0 со ссылкой на её текст. `README.md`: что это, установка, требования к потребителю (таблица из задачи 8), команды.

- [ ] **Step 9: Проверить и закоммитить.** Run: `pnpm check`. Expected: линт и типы без ошибок, 10 тестов PASS. Коммит включает `docs/`: `git add -A && git commit -m "chore: каркас пакета и правила стилей"`.

---

### Task 2: Токены и темы

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/themes/classic.css`, `.storybook/themes/probe.css`
- Test: `tests/theme-contract.test.ts`

**Interfaces:**
- Produces: токены из таблиц ниже. Другие файлы используют только эти имена. Производные токены для строк, шапок и панелей добавляют этапы, где появляется их первый потребитель.

Базовые:

| Токен | `tokens.css` | `classic.css` | `probe.css` |
|---|---|---|---|
| `--autobus-color-surface` | `#fff` | `#fff` | `#fffaf0` |
| `--autobus-color-text` | `#212529` | `#000` | `#3b0764` |
| `--autobus-color-border` | `#ced4da` | `#a3d0e4` | `#c084fc` |
| `--autobus-color-base` | `#e9ecef` | `#d9ecf5` | `#f3e8ff` |
| `--autobus-color-on-base` | `#212529` | `#003f59` | `#3b0764` |
| `--autobus-color-primary` | `#2563eb` | `#3f7ea3` | `#be123c` |
| `--autobus-color-on-primary` | `#fff` | `#fff` | `#fff1f2` |
| `--autobus-color-error` | `#dc3545` | `#dc3545` | `#b45309` |
| `--autobus-color-success` | `#198754` | `#5cb85c` | `#0f766e` |
| `--autobus-color-warning` | `#ffc107` | `#ffbb5b` | `#a16207` |
| `--autobus-font-family` | `system-ui, sans-serif` | `"MS Sans Serif", arial, serif` | `georgia, serif` |
| `--autobus-font-size` | `14px` | `12px` | `18px` |
| `--autobus-line-height` | `1.5` | `1.5` | `1.4` |
| `--autobus-radius` | `4px` | `4px` | `22px` |
| `--autobus-control-height` | `32px` | `30px` | `48px` |
| `--autobus-space` | `4px` | `3px` | `6px` |

Производные (в `tokens.css` формулы, `classic.css` уточняет, `probe.css` не задаёт ни одного):

| Токен | Формула | `classic.css` |
|---|---|---|
| `--autobus-color-base-hover` | `color-mix(in oklch, var(--autobus-color-base), var(--autobus-color-on-base) 10%)` | `#55c5f3` |
| `--autobus-color-base-active` | то же, 20% | `#bfd0d9` |
| `--autobus-color-primary-hover` | `color-mix(in oklch, var(--autobus-color-primary), var(--autobus-color-on-primary) 10%)` | `#3f7ea3` |
| `--autobus-color-primary-active` | то же, 20% | `#6fbddd` |
| `--autobus-focus-ring-width` | `3px` | не задаёт |
| `--autobus-focus-ring-base` | `color-mix(in srgb, var(--autobus-color-border) 50%, transparent)` | `transparent` |
| `--autobus-focus-ring-primary` | `color-mix(in srgb, var(--autobus-color-primary) 50%, transparent)` | не задаёт |
| `--autobus-disabled-opacity` | `0.65` | не задаёт |
| `--autobus-disabled-filter` | `grayscale(0.1)` | не задаёт |
| `--autobus-transition-duration` | `0.15s` | не задаёт |

- [ ] **Step 1: Написать падающий тест `tests/theme-contract.test.ts`.** Файлы читаются через `node:fs`, имена собираются регулярным выражением `/^\s*(--autobus-[\w-]+)\s*:/gm`.

```ts
test('tokens.css объявляет все базовые токены', () => {
	expect(names('src/styles/tokens.css')).toEqual(expect.arrayContaining(baseTokens));
});
test.each(['src/styles/themes/classic.css', '.storybook/themes/probe.css'])('%s задаёт все базовые токены', (file) => {
	expect(names(file)).toEqual(expect.arrayContaining(baseTokens));
});
test.each(['src/styles/themes/classic.css', '.storybook/themes/probe.css'])('%s не содержит неизвестных токенов', (file) => {
	const known = new Set(names('src/styles/tokens.css'));
	expect(names(file).filter((name) => !known.has(name))).toEqual([]);
});
test('проверочная тема не трогает производные токены', () => {
	expect([...names('.storybook/themes/probe.css')].sort()).toEqual([...baseTokens].sort());
});
```

`baseTokens`: 16 имён из первой таблицы, массивом в самом тесте.

- [ ] **Step 2: Убедиться, что тест падает.** Run: `pnpm test`. Expected: FAIL, `ENOENT … tokens.css`.
- [ ] **Step 3: Создать три файла по таблицам.** Всё внутри одного `:root`, сверху комментарий, что за слой.
- [ ] **Step 4: Проверить и закоммитить.** Run: `pnpm check`. Expected: PASS. `git commit -m "feat: токены, тема classic и проверочная тема"`.

---

### Task 3: Button, Storybook и тесты в браузере

**Files:**
- Create: `src/components/button/{index.ts,button.tsx,button-props.ts,button-variant.ts,button.module.scss,button.stories.tsx,button.browser.test.tsx}`, `.storybook/{main.ts,preview.tsx,themes.ts}`, `docs/behavior/{_template.md,button.md}`
- Create: `vite.config.ts`
- Modify: `vitest.config.ts`, `package.json`
- Test: `src/components/button/button.browser.test.tsx`, `tests/behavior-registry.test.ts`

**Interfaces:**
- Consumes: токены задачи 2.
- Produces:
  - `const ButtonVariant = { Base: 'base', Primary: 'primary' } as const` и тип с тем же именем
  - `interface ButtonProps extends ComponentProps<'button'> { variant?: ButtonVariant }`
  - `function Button(props: ButtonProps)`
  - `.storybook/themes.ts`: `type ThemeName = 'classic' | 'probe'`, `const themeNames: readonly ThemeName[]`, `applyTheme(name: ThemeName): void`
  - Проекты Vitest `browser` (`src/**/*.browser.test.tsx`) и `storybook`.

- [ ] **Step 1: Заполнить реестр.** `_template.md`: таблица «№ | Правило | Источник | История | Тест», раздел «Ошибки Kendo, которые не повторяем», раздел «Осознанные отличия вида». `button.md`:

| № | Правило | Источник |
|---|---|---|
| BT-1 | Кнопка внутри формы не отправляет её, пока не задан `type="submit"` | Стандарт Kendo |
| BT-2 | Недоступная кнопка не вызывает `onClick`, полупрозрачна | Стандарт Kendo |
| BT-3 | Enter и пробел срабатывают как клик | Стандарт Kendo |
| BT-4 | Текст не переносится на вторую строку | Стандарт Kendo |
| BT-5 | Размеры не зависят от корневого шрифта страницы | Решение кита |

- [ ] **Step 2: Написать падающий тест реестра `tests/behavior-registry.test.ts`.** Он собирает номера правил (`/^\| ([A-Z]{2}-\d+[а-я]?) \|/gm`) из `docs/behavior/*.md`, кроме `_template.md`, и требует, чтобы каждый номер встречался в начале названия теста (`'BT-1: …'`) в каком-нибудь `src/**/*.test.{ts,tsx}`. Сообщение об ошибке перечисляет номера без теста. Run: `pnpm test`. Expected: FAIL, `BT-1, BT-2, BT-3, BT-4, BT-5`.

- [ ] **Step 3: Подключить Storybook и Chromium.** Dev: `storybook`, `@storybook/react-vite`, `@storybook/addon-docs`, `@storybook/addon-vitest` 11.0.5; `@vitest/browser-playwright@5.1.2`, `playwright@1.66.0`, `vitest-browser-react@2.3.0`. Затем `pnpm exec playwright install chromium`. Новый `vite.config.ts` содержит `plugins: [react()]` и `css.modules.localsConvention: 'camelCase'`, его подхватывает Storybook, а `vitest.config.ts` подключает через `mergeConfig`. Проекты Vitest `extends: true`; у каждого браузерного проекта `instances: [{ browser: 'chromium', name: '<имя проекта>' }]`. Проект `storybook` подключает `storybookTest({ configDir: '.storybook' })`. `.storybook/main.ts`: истории `../src/**/*.stories.tsx`. Скрипты: `test` → `vitest run --project unit --project browser --project storybook`, `storybook` → `storybook dev -p 6006`, `storybook:build` → `storybook build -o storybook-static`.

- [ ] **Step 4: Сделать переключатель тем.** `themes.ts` импортирует обе темы через `?inline`. `applyTheme` пишет текст темы в `<style id="autobus-theme">` и каждый раз переносит его в конец `document.head`, чтобы тема стояла после `tokens.css`. `preview.tsx` импортирует `tokens.css`, объявляет `globalTypes.theme` с тулбаром, `initialGlobals: { theme: 'classic' }` и декоратор, который вызывает `applyTheme`.

- [ ] **Step 5: Написать падающие тесты `button.browser.test.tsx`.** В `beforeEach` вызвать `applyTheme('classic')` и поставить `document.documentElement.style.fontSize = '16px'`. `style(locator)` возвращает `getComputedStyle`, `height()` высоту единственной кнопки из `getBoundingClientRect()`.

```tsx
test('BT-1: не отправляет форму без type="submit"', async () => {
	const onSubmit = vi.fn((event: FormEvent) => { event.preventDefault(); });
	await render(<form onSubmit={onSubmit}><Button>Обычная</Button><Button type='submit'>Отправить</Button></form>);
	await page.getByRole('button', { name: 'Обычная' }).click();
	expect(onSubmit).not.toHaveBeenCalled();
	await page.getByRole('button', { name: 'Отправить' }).click();
	expect(onSubmit).toHaveBeenCalledOnce();
});
test('BT-2: недоступная кнопка не нажимается и полупрозрачна', async () => {
	const onClick = vi.fn();
	await render(<Button disabled onClick={onClick}>Ок</Button>);
	await page.getByRole('button').click({ force: true });
	expect(onClick).not.toHaveBeenCalled();
	expect(style(page.getByRole('button')).opacity).toBe('0.65');
});
test('BT-3: Enter и пробел срабатывают как клик', async () => {
	const onClick = vi.fn();
	await render(<Button onClick={onClick}>Ок</Button>);
	await userEvent.keyboard('{Tab}{Enter} ');
	expect(onClick).toHaveBeenCalledTimes(2);
});
test('BT-4: текст не переносится', async () => {
	await render(<div style={{ width: 60 }}><Button>Очень длинная подпись кнопки</Button></div>);
	const range = document.createRange();
	range.selectNodeContents(page.getByRole('button').element());
	const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
	expect(lines.size).toBe(1);
});
test.each(['12px', '16px'])('BT-5: корневой шрифт %s не меняет размер', async (fontSize) => {
	document.documentElement.style.fontSize = fontSize;
	await render(<Button>Ок</Button>);
	expect([height(), style(page.getByRole('button')).fontSize]).toEqual([30, '12px']);
});
test('тема меняет кнопку целиком', async () => {
	await render(<Button>Ок</Button>);
	const look = () => { const s = style(page.getByRole('button')); return [s.backgroundColor, height(), s.borderRadius, s.fontSize, s.fontFamily]; };
	expect(look()).toEqual(['rgb(217, 236, 245)', 30, '4px', '12px', '"MS Sans Serif", arial, serif']);
	applyTheme('probe');
	await expect.poll(look).toEqual(['rgb(243, 232, 255)', 48, '22px', '18px', 'georgia, serif']);
});
test('className и style потребителя сохраняются вместе со своими', async () => {
	await render(<Button className='mine' style={{ marginTop: 7 }}>Ок</Button>);
	const element = page.getByRole('button').element();
	expect(element.classList.length).toBeGreaterThan(1);
	expect([element.classList.contains('mine'), getComputedStyle(element).marginTop]).toEqual([true, '7px']);
});
```

- [ ] **Step 6: Убедиться, что тесты падают.** Run: `pnpm test`. Expected: FAIL, нет модуля `./button`.

- [ ] **Step 7: Написать Button.** `type` по умолчанию `button`, остальные пропсы уходят на `<button>`, вариант задаётся атрибутом `data-variant`. Вид: `inline-flex` по центру, высота `--autobus-control-height`, `padding-inline: calc(var(--autobus-space) * 3)`, `gap: calc(var(--autobus-space) * 2)`, рамка `1px`: у обычной кнопки `--autobus-color-border`, при наведении и нажатии и у основной кнопки цвета фона, `white-space: nowrap`, переход `--autobus-transition-duration`. Наведение и нажатие только у доступной кнопки. Кольцо фокуса на `:focus` через `box-shadow: 0 0 0 var(--autobus-focus-ring-width) …`: так сейчас ведёт себя Kendo.

- [ ] **Step 8: Написать истории.** `Base`, `Primary`, `Disabled`, `Submit` (в форме). У `Base` в `play` клик и проверка `onClick`.

- [ ] **Step 9: Проверить и закоммитить.** Run: `pnpm check && pnpm storybook:build`. Expected: все проекты PASS, Storybook собран. `git commit -m "feat: Button, Storybook, тесты в браузере и реестр поведения"`.

---

### Task 4: Иконки

**Files:**
- Create: `scripts/fetch-npm-package.ts`, `scripts/import-icons.ts`, `src/icons/{index.ts,icon-definition.ts,<имя>-icon.ts × 12}`, `src/components/icon/{index.ts,icon.tsx,icon-props.ts,icon.module.scss,icon.stories.tsx,icon.browser.test.tsx}`
- Modify: `src/components/button/{button.tsx,button-props.ts,button.stories.tsx,button.browser.test.tsx}`, `docs/behavior/button.md`, `package.json`
- Test: `scripts/fetch-npm-package.test.ts`

**Interfaces:**
- Produces:
  - `fetchNpmPackage(options: { name: string; version: string; integrity: string; targetDir: string }): Promise<string>`: путь к распакованной папке `package`
  - `interface IconDefinition { viewBox: string; path: string }`
  - `const Icon: (props: IconProps) => ReactNode`, где `interface IconProps extends Omit<ComponentProps<'svg'>, 'children'> { icon: IconDefinition }`
  - `ButtonProps` получает `icon?: IconDefinition`
  - Иконки: `saveIcon`, `plusIcon`, `pencilIcon`, `trashIcon`, `xIcon`, `checkIcon`, `caretAltDownIcon`, `calendarIcon`, `clockIcon`, `searchIcon`, `arrowRotateCwIcon`, `fileExcelIcon`.

- [ ] **Step 1: Написать падающий тест загрузчика.** Подменить `fetch` архивом, собранным в тесте через `tar`:

```ts
test('распаковывает пакет с верной контрольной суммой', async () => {
	const dir = await fetchNpmPackage({ name: 'sample', version: '1.0.0', integrity, targetDir });
	expect(readFileSync(join(dir, 'index.js'), 'utf8')).toBe('export {};\n');
});
test('отклоняет пакет с чужой контрольной суммой и ничего не оставляет', async () => {
	await expect(fetchNpmPackage({ name: 'sample', version: '1.0.0', integrity: 'sha512-AAAA', targetDir })).rejects.toThrow('sample@1.0.0');
	expect(existsSync(targetDir)).toBe(false);
});
test('второй вызов не ходит в сеть', async () => {
	await load(); await load();
	expect(fetchMock).toHaveBeenCalledOnce();
});
```

Run: `pnpm test`. Expected: FAIL, нет модуля.

- [ ] **Step 2: Написать `fetchNpmPackage`.** Архив с `https://registry.npmjs.org/<name>/-/<имя без scope>-<version>.tgz`, проверка `sha512` до распаковки, распаковка командой `tar`. Run: `pnpm test`. Expected: PASS.

- [ ] **Step 3: Написать `scripts/import-icons.ts` и выполнить его.** Источник `@progress/kendo-svg-icons` 4.12.0, integrity `sha512-86HXEuYoa3RZvTcdwNsdK1aVX5LLtOywOkEuYgSJ7jC9blo3fuo5gvvDKlFLF4TpogFrezPpH2AXD/pQW468zw==`, файл `dist/index.es.js` читается как текст и не исполняется. Скрипт берёт имена аргументами, для каждой иконки достаёт `viewBox` и единственный `<path d>`, при другом содержимом завершается ошибкой, пишет `src/icons/<имя>-icon.ts` и обновляет `index.ts`. Скрипт `icons:import` → `node scripts/import-icons.ts`. Run: `pnpm icons:import save plus pencil trash x check caret-alt-down calendar clock search arrow-rotate-cw file-excel`. Expected: 12 файлов в `src/icons/`.

- [ ] **Step 4: Написать падающие тесты Icon и кнопки с иконкой.** Добавить в `button.md` правило `BT-7 | Кнопка только с иконкой квадратная | Стандарт Kendo`.

```tsx
test('иконка 16px, цвет текста, скрыта от скринридера', async () => {
	const { container } = await render(<span style={{ color: 'rgb(1, 2, 3)' }}><Icon icon={saveIcon} /></span>);
	const svg = container.querySelector('svg')!;
	expect([svg.getBoundingClientRect().width, svg.getBoundingClientRect().height, getComputedStyle(svg).fill]).toEqual([16, 16, 'rgb(1, 2, 3)']);
	expect(svg.getAttribute('aria-hidden')).toBe('true');
});
test('BT-7: кнопка только с иконкой квадратная', async () => {
	await render(<Button icon={saveIcon} aria-label='Сохранить' />);
	const box = page.getByRole('button').element().getBoundingClientRect();
	expect([box.width, box.height]).toEqual([30, 30]);
});
```

Run: `pnpm test`. Expected: FAIL.

- [ ] **Step 5: Реализовать.** Размер иконки: компонентный токен `--autobus-icon-size`, базовое значение `16px` добавить в `tokens.css` как производный токен. Кнопка без `children` получает `data-icon-only`. Иконка не сжимается (`flex-shrink: 0`). Истории: `Icon/Все иконки`, `Button/WithIcon`, `Button/IconOnly`.

- [ ] **Step 6: Проверить и закоммитить.** Run: `pnpm check`. Expected: PASS. `git commit -m "feat: иконки и кнопка с иконкой"`.

---

### Task 5: Тексты и KitProvider

**Files:**
- Create: `src/messages/{ru.ts,kit-message-key.ts,kit-messages.ts,translate.ts,create-translate.ts}`, `src/internal/{kit-context.ts,use-translate.ts}`, `src/components/kit-provider/{index.ts,kit-provider.tsx,kit-provider-props.ts,kit-provider.stories.tsx,kit-provider.browser.test.tsx}`
- Test: `src/messages/create-translate.test.ts`

**Interfaces:**
- Produces:

```ts
// ru.ts: этап 0 содержит два ключа, остальные приходят со своими компонентами
export const ru = { noData: 'Нет данных', selectedOfTotal: '{selected} из {total}' } as const;

export type KitMessageKey = keyof typeof ru;
export const kitMessageKeys: readonly KitMessageKey[];
export type KitMessages = { [K in KitMessageKey]?: Readonly<Record<string, string>> };

type Placeholder<T extends string> = T extends `${string}{${infer Name}}${infer Rest}` ? Name | Placeholder<Rest> : never;
export type Translate = <K extends KitMessageKey>(
	key: K,
	...args: [Placeholder<(typeof ru)[K]>] extends [never] ? [] : [values: Record<Placeholder<(typeof ru)[K]>, string | number>]
) => string;

export function createTranslate(locale: string, messages: KitMessages): Translate;
export function useTranslate(): Translate; // src/internal, без KitProvider работает по-русски
export interface KitProviderProps { locale?: string; messages?: KitMessages; children: ReactNode }
```

`kit-provider/index.ts` экспортирует `KitProvider`, `KitProviderProps`, `KitMessages`, `KitMessageKey`, `kitMessageKeys`. Форматы дат и чисел (CM-1) добавят этапы 1 и 5.

- [ ] **Step 1: Написать падающие тесты `create-translate.test.ts`**

```ts
const messages = { selectedOfTotal: { en: '{selected} of {total}' }, noData: { en: '', ru: 'Пусто' } };

test('перевод на язык словаря', () => {
	expect(createTranslate('en', messages)('selectedOfTotal', { selected: 2, total: 5 })).toBe('2 of 5');
});
test('en-US берёт текст en', () => {
	expect(createTranslate('en-US', messages)('selectedOfTotal', { selected: 2, total: 5 })).toBe('2 of 5');
});
test('точный язык важнее общего', () => {
	expect(createTranslate('en-US', { noData: { en: 'No data', 'en-US': 'Nothing' } })('noData')).toBe('Nothing');
});
test('пустой перевод заменяется русским из словаря', () => {
	expect(createTranslate('en', messages)('noData')).toBe('Пусто');
});
test('ключа нет в словаре: встроенный русский текст', () => {
	expect(createTranslate('en', {})('noData')).toBe('Нет данных');
});
test('значения подставляются буквально и один раз', () => {
	expect(createTranslate('ru', {})('selectedOfTotal', { selected: '{total}', total: '$&' })).toBe('{total} из $&');
});
test('неизвестная подстановка перевода остаётся видимой', () => {
	expect(createTranslate('en', { noData: { en: 'No {what}' } })('noData')).toBe('No {what}');
});
test('словарь и вызов типизированы', () => {
	const t = createTranslate('ru', {});
	// @ts-expect-error нет такого ключа
	const typo: KitMessages = { noDta: { en: 'No data' } };
	// @ts-expect-error подстановка обязательна
	expect(t('selectedOfTotal')).toBe('{selected} из {total}');
	expect(typo).toBeDefined();
});
```

- [ ] **Step 2: Убедиться, что тесты падают.** Run: `pnpm test`. Expected: FAIL, нет модуля.
- [ ] **Step 3: Реализовать `createTranslate`.** Порядок: точный язык, язык без региона, `ru` из словаря, встроенный `ru`; пустая строка считается отсутствием. Подстановка одним проходом `replace` с функцией.
- [ ] **Step 4: Написать падающий тест KitProvider.** Тестовый компонент `Probe` выводит `useTranslate()('noData')` в `<span data-testid="probe">`.

```tsx
const messages = { noData: { en: 'No data' } };

test('без провайдера текст русский', async () => {
	await render(<Probe />);
	await expect.element(page.getByTestId('probe')).toHaveTextContent('Нет данных');
});
test('смена locale обновляет текст, недостающий язык показывается по-русски', async () => {
	const screen = await render(<KitProvider locale='en' messages={messages}><Probe /></KitProvider>);
	const element = page.getByTestId('probe').element();
	expect(element.textContent).toBe('No data');
	await screen.rerender(<KitProvider locale='tr' messages={messages}><Probe /></KitProvider>);
	expect(element.textContent).toBe('Нет данных');
	expect(element.isConnected).toBe(true);
});
```

- [ ] **Step 5: Реализовать контекст, хук и провайдер.** Функция перевода мемоизируется по `locale` и `messages`. История `KitProvider/Тексты` показывает все ключи в `ru`, в `en` с полным словарём и в `en` с одним ключом.
- [ ] **Step 6: Проверить и закоммитить.** Run: `pnpm check`. Expected: PASS. `git commit -m "feat: KitProvider и переводы через словарь приложения"`.

---

### Task 6: Снимки вида в двух темах

**Files:**
- Create: `tests/visual/stories.visual.test.tsx`
- Modify: `vitest.config.ts`, `package.json`

**Interfaces:**
- Consumes: `applyTheme`, `themeNames`.
- Produces: проект Vitest `visual`, скрипты `test:visual` и `test:visual:update` (`vitest run --project visual --update`). Новая история попадает в снимки сама.

- [ ] **Step 1: Написать тест.** `import.meta.glob('../../src/**/*.stories.tsx', { eager: true })` → `composeStories` → для каждой пары «история, тема» отдельный тест `<имя файла>-<экспорт>-<тема>` латиницей, например `button-base-classic`: `applyTheme`, `render` внутри `<div data-testid="frame">` с отступом `8px` и фоном `--autobus-color-surface`, затем `toMatchScreenshot` с тем же именем. Переходы отключаются стилем `*, *::before, *::after { transition: none !important; }`.
- [ ] **Step 2: Создать эталоны.** Run: `pnpm test:visual:update`, затем `pnpm test:visual`. Expected: второй прогон PASS. Открыть снимки `Button` и убедиться, что темы непохожи.
- [ ] **Step 3: Проверить, что снимок ловит поломку.** Временно заменить в `button.module.scss` `--autobus-radius` на `0`. Run: `pnpm test:visual`. Expected: FAIL у историй Button. Вернуть как было.
- [ ] **Step 4: Закоммитить.** В git попадают только эталоны Linux, их создаёт CI в задаче 9. Локальные `-darwin` исключены в `.gitignore`: шрифты систем отличаются. `git commit -m "test: снимки историй в двух темах"`.

---

### Task 7: Стенд сверки с темой Kendo

**Files:**
- Create: `stand/{index.html,reference.html,reference.ts,reference-overrides.css,kit.html,kit.tsx,vite.config.ts,fetch-reference.ts,compare.ts,stand-case.ts,cases.tsx,style-difference.ts,diff-styles.ts}`
- Modify: `package.json`, `docs/behavior/button.md`, `README.md`
- Test: `stand/diff-styles.test.ts`

**Interfaces:**
- Consumes: `fetchNpmPackage`, `Button`, `saveIcon`.
- Produces:

```ts
export type StandState = 'normal' | 'hover' | 'active' | 'focus';
export interface StandCase {
	name: string;
	referenceHtml: string;
	render: () => ReactNode;
	states: readonly StandState[];
	accepted?: Readonly<Record<string, string>>; // свойство → причина осознанного отличия
}
export interface StyleDifference { property: string; reference: string; kit: string }
export function diffStyles(reference: Record<string, string>, kit: Record<string, string>, accepted?: Readonly<Record<string, string>>): StyleDifference[];
```

- [ ] **Step 1: Написать падающие тесты `diffStyles`**

```ts
test('одинаковые стили', () => { expect(diffStyles({ height: '29px' }, { height: '29px' })).toEqual([]); });
test('расхождение называет свойство и оба значения', () => {
	expect(diffStyles({ height: '29px' }, { height: '32px' })).toEqual([{ property: 'height', reference: '29px', kit: '32px' }]);
});
test('цвет отличается не больше чем на 1 в канале', () => {
	expect(diffStyles({ color: '191,208,217,255' }, { color: '192,208,217,255' })).toEqual([]);
	expect(diffStyles({ color: '191,208,217,255' }, { color: '193,208,217,255' })).toHaveLength(1);
});
test('осознанное отличие пропускается', () => {
	expect(diffStyles({ fontFamily: 'serif' }, { fontFamily: 'sans-serif' }, { fontFamily: 'причина' })).toEqual([]);
});
```

Run: `pnpm test`. Expected: FAIL. Реализовать, повторить: PASS.

- [ ] **Step 2: Сделать эталон.** `fetch-reference.ts` берёт `@progress/kendo-theme-bootstrap` 14.5.0, integrity `sha512-ieqjMCDKKsNz+jeydGdb8GjT6oC0QiYiXl1ri5NbFkfhM5jp9qJURAfVX/9o9/CcI2qcpSlZlfDaqjKB5zwYVQ==`, в `stand/.reference/`. `reference.html` подключает оттуда `dist/bootstrap-urban.css`, затем `reference-overrides.css`: `html { font-size: 12px }` и переменные `--kendo-*`, у которых проект задал своё значение (цвета `base`, `on-base`, `base-hover`, `border`, `primary`, `on-primary`, `primary-hover`, `primary-active`, радиус 4px, шрифт 12px). Там же два правила проекта: `.k-button` с рамкой `--kendo-color-border` и `.k-button:focus` без тени. Скриптов Kendo на странице нет.

- [ ] **Step 3: Описать случаи кнопки в `cases.tsx`.** `base`, `primary`, `base disabled`, `base + иконка`, `только иконка`. Разметка эталона: `<button class="k-button"><span class="k-button-text">Сохранить</span></button>`; для `primary` добавляется `k-button-primary`; иконка `<span class="k-icon k-svg-icon k-button-icon"><svg …></span>`, у кнопки только с иконкой ещё `k-icon-button`; недоступная с `k-disabled` и `disabled`. Все состояния у `base` и `primary`, у остальных `normal`.

- [ ] **Step 4: Собрать страницу и сравнение.** `pnpm stand` скачивает эталон и открывает `index.html`: слева эталон, справа кит, в двух `iframe`. `pnpm stand:check` запускает `compare.ts`: список случаев он берёт со страницы (`window.standCases`: имя, состояния, `accepted`), потому что Node не исполняет TSX. Playwright приводит обе стороны в каждое состояние настоящей мышью и фокусом, снимает `width, height, paddingInline, gap, fontFamily, fontSize, lineHeight, fontWeight, borderRadius, color, backgroundColor, borderTopColor, boxShadow, opacity, filter`, цвета приводит к RGBA через canvas, сохраняет пары снимков в `stand/.reference/shots/`, печатает таблицу расхождений и завершается с кодом 1, если они есть.

Ожидаемый эталон при шрифте 12px, чтобы отличить ошибку стенда от ошибки кнопки:

| Состояние | `base`: фон | `base`: рамка | `primary`: фон и рамка | Кольцо |
|---|---|---|---|---|
| normal | 217,236,245 | 163,208,228 | 63,126,163 | нет |
| hover | 85,197,243 | 85,197,243 | 63,126,163 | нет |
| active | 191,208,217 | 191,208,217 | 111,189,221 | только `primary`, 3px |
| focus | 217,236,245 | 163,208,228 | 63,126,163 | только `primary`, 3px |

Числа сняты с работающих контролов, полный список в `docs/classic-measurements.md`.

- [ ] **Step 5: Свести расхождения к нулю.** Высота 30px вместо 29px уже решена владельцем, она сразу идёт в `accepted`. Каждое либо исправить в теме или кнопке, либо записать в `accepted` и в раздел «Осознанные отличия вида» файла `button.md`. Run: `pnpm stand:check`. Expected: `Расхождений нет`, код 0.

- [ ] **Step 6: Закоммитить.** Run: `pnpm check`. Expected: PASS. `git commit -m "test: стенд сверки с открытой темой"`.

---

### Task 8: Пробный потребитель

**Files:**
- Create: `tests/consumer/check.ts`, `tests/consumer/template/{package.json,.npmrc.template,index.html,vite.config.ts,tsconfig.backoffice.json,tsconfig.cms.json,src/main.tsx,src/own.module.scss}`
- Modify: `package.json`, `README.md`, спек (раздел 4, «Что нужно от потребителя»)

**Interfaces:**
- Consumes: опубликованные пути пакета: `tokens.css`, `themes/classic.css`, `button`, `icons`.
- Produces: скрипт `test:consumer` → `node tests/consumer/check.ts`.

- [ ] **Step 1: Сделать шаблон.** Vite-конфиг: `react()`, `localsConvention: 'camelCase'` и маленький плагин, который пишет в `dist/modules.json` все `moduleIds` чанков. `optimizeDeps` и `dedupe` не заданы намеренно. `main.tsx` рисует `<Button icon={saveIcon}>` с классом из `own.module.scss`, где есть `.camelName` и `.kebab-name`. Настройки TypeScript:

| Файл | Флаги |
|---|---|
| `tsconfig.backoffice.json` | `strict`, `lib: [ES2022, DOM, DOM.Iterable]`, `module: ESNext`, `moduleResolution: bundler`, `jsx: react-jsx`, `allowJs`, `isolatedModules`, `esModuleInterop`, `skipLibCheck`, `types: ["vite/client"]` |
| `tsconfig.cms.json` | то же, но без `strict`: `strictNullChecks: true`, `noImplicitAny: false`, `lib: [ES2021, DOM, DOM.Iterable]` |

`skipLibCheck` исходники кита не пропускает: они `.ts`, а не `.d.ts`.

- [ ] **Step 2: Написать `check.ts`.** Во временной папке: копия шаблона, кит подключён как `git+file://<корень>#<HEAD>`, `.npmrc` с `allow-git=root`, npm 12 через `npx -y npm@12`. Скрипт отказывается работать, если есть незакоммиченные файлы в `src` или `package.json`. Проверки по порядку, каждая печатает `ok` или причину:

1. `npm install`, удалить `node_modules`, `npm ci`. Затем смена версии: в клоне репозитория во временной папке сделать ещё один коммит, поставить его через `npm install --allow-git=all …`, снова `npm ci` с `allow-git=root`.
2. В установленном ките нет `*.test.*`, `*.stories.*`, `__screenshots__`; есть `LICENSE` и `NOTICE`.
3. `tsc` 6.0.3 с `tsconfig.backoffice.json` и `tsc` 5.9.3 с `tsconfig.cms.json` без ошибок.
4. `vite build`: в `modules.json` ровно один путь на `/react/cjs/react.production.js`, есть `save-icon`, нет `kit-provider` и `calendar-icon`.
5. `vite preview` и `vite` (dev), оба раза в Chromium: кнопка есть, фон `rgb(217, 236, 245)`, высота 30, оба своих класса применились, ошибок страницы нет.

Код выхода 1 при первой неудаче. Процессы и временная папка убираются и при ошибке.

- [ ] **Step 3: Убедиться, что проверка ловит поломку.** Во временной ветке обернуть содержимое `Button` в `KitProvider` и закоммитить. Run: `pnpm test:consumer`. Expected: FAIL на пункте 4. Вернуться на рабочую ветку, ветку удалить.
- [ ] **Step 4: Прогнать на настоящем коде.** Run: `pnpm test:consumer`. Expected: пять `ok`, код 0.
- [ ] **Step 5: Записать требования.** В `README.md` и в раздел 4 спека: `.npmrc` с `allow-git=root` (npm 12+), обновление версии командой `npm install --allow-git=all "github:StarkElessar/autobus-one-kit#<тег>"`, `css.modules.localsConvention: 'camelCase'`, `sass-embedded`, `vite/client` в типах. Формулировку спека «окончательно подтверждает этап 0» заменить итогом проверки.
- [ ] **Step 6: Закоммитить.** Run: `pnpm check`. `git commit -m "test: установка кита в пробный проект через npm"`.

---

### Task 9: CI, GitHub и Storybook на Pages

**Files:**
- Create: `.github/workflows/{ci.yml,pages.yml,update-screenshots.yml}`
- Modify: `README.md`

> Создание публичного репозитория `StarkElessar/autobus-one-kit` владелец разрешил. Перед отправкой весь код должен быть им вычитан.

- [ ] **Step 1: Написать workflow.** Везде `ubuntu-latest`, Node 24, `actions/checkout@v7` с `fetch-depth: 0`, `pnpm/action-setup@v6`, `actions/setup-node@v7` с кэшем pnpm, `pnpm install --frozen-lockfile`, `pnpm exec playwright install --with-deps chromium`, `permissions: contents: read`.

| Файл | Когда | Что делает |
|---|---|---|
| `ci.yml` | PR и push в `master` | `pnpm check`, `pnpm test:visual`, `pnpm test:consumer`, `pnpm storybook:build`; при ошибке выкладывает снимки (`actions/upload-artifact@v7`) |
| `update-screenshots.yml` | Вручную | `pnpm test:visual:update`, выкладывает папки `__screenshots__` архивом |
| `pages.yml` | Push в `master` | `pnpm storybook:build`, `actions/upload-pages-artifact@v5`, `actions/deploy-pages@v5`; права `pages: write`, `id-token: write` |

- [ ] **Step 2: Проверить, что публиковать можно.** Просмотреть `git log -p` целиком по правилам раздела 11 спека и поискать внутренние имена и адреса: список слов держать вне репозитория. Проверить, что все коммиты подписаны e-mail из задачи 1. Expected: совпадений нет.
- [ ] **Step 3: Создать репозиторий и отправить `master`.** Включить Pages с источником GitHub Actions.
- [ ] **Step 4: Получить эталоны Linux.** Запустить `update-screenshots.yml`, скачать архив, просмотреть снимки, закоммитить: `git commit -m "test: эталонные снимки для CI"`, отправить.
- [ ] **Step 5: Проверить.** Expected: `ci.yml` зелёный на последнем коммите, Storybook открывается по адресу Pages, переключатель тем меняет кнопку.

---

### Task 10: Установка в BackOffice и тег v0.1.0

**Files:**
- Modify: `package.json` (версия), ветка в BackOffice: `package.json`, `package-lock.json`, `.npmrc`, `vite.config.ts` и временный импорт кнопки в существующем React-приложении

> Тег, ветку и черновой PR в BackOffice владелец разрешил. PR не сливать. Связи с файлами BackOffice в этот репозиторий не записываются.

- [ ] **Step 1: Прогнать всё локально.** Run: `pnpm check && pnpm test:visual && pnpm stand:check && pnpm test:consumer`. Expected: всё PASS.
- [ ] **Step 2: Выпустить тег.** Версия `0.1.0` и тег `v0.1.0` одним коммитом: `git commit -m "release: v0.1.0"`, `git tag v0.1.0`, отправить.
- [ ] **Step 3: Подключить в BackOffice в отдельной ветке.** Зависимость `github:StarkElessar/autobus-one-kit#v0.1.0`, `allow-git=root`, `localsConvention: 'camelCase'`, временная кнопка. Run: `npm ci && npm run ci`, затем dev-сервер. Expected: сборка проходит; кнопка на месте, фон `rgb(217, 236, 245)`, высота 30px; остальные экраны приложения выглядят как раньше.
- [ ] **Step 4: Проверить на CI BackOffice.** Черновой PR, конвейер ставит зависимости через `npm ci` на чистой машине. Expected: зелёный. Если нет: исправить в ките, выпустить `v0.1.1`, повторить. Если не помогают разумные настройки, перейти на тег с готовым `dist` (раздел 10 спека).
- [ ] **Step 5: Принять этап.** Пройти семь пунктов приёмки, результат с доказательством по каждому показать владельцу. Он решает, что делать с черновым PR.

## Приёмка: где проверяется

| Пункт спека | Задача |
|---|---|
| 1. `npm ci` на чистой машине без SSH | 8 (локально), 10 (CI BackOffice) |
| 2. Кнопка в dev и production, один React, лишнего в бандле нет | 8, 10 |
| 3. `tsc` с настройками BackOffice и CMS | 8 |
| 4. Storybook, тесты, линтеры одной командой и в CI | 3 (`pnpm check`), 9. Снимки и пробный потребитель запускаются отдельными командами: им нужны эталоны системы и чистый коммит |
| 5. Стенд показывает кнопку рядом с эталоном | 7 |
| 6. Смена темы меняет цвет, размер, радиус, шрифт | 3, 6 |
| 7. Другой язык и русский вместо недостающего ключа | 5 |
