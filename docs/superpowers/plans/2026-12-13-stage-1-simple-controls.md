# autobus-one-kit, этап 1 «Простые контролы»: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** на ките можно собрать обычную форму без списков и дат: текст, число, маска, телефон, флажок, варианты, группа кнопок и строка поля с ошибкой с сервера.

**Architecture:** поля собраны из одной внутренней основы `InputBase` (рамка, `<input>`, связь с `Field`), поверх неё каждое добавляет только своё поведение. Набор, курсор и отмену ведёт Maskito через один внутренний хук. Разбор чисел и номеров это чистые функции без React, правила номеров загружаются через `import()`.

**Tech Stack:** как в этапе 0, плюс `@maskito/core`, `@maskito/kit`, `@maskito/react` 5.7, `libphonenumber-js` 1.13, `@floating-ui/dom` 1.

**Spec:** [2026-12-13-stage-1-simple-controls-design.md](../specs/2026-12-13-stage-1-simple-controls-design.md). Правила с номерами (SC, IN, TA, NI, MI, PH, CH, RG, BG, FD) описаны там, здесь только ссылки на них.

## Global Constraints

Действуют все ограничения [плана этапа 0](2026-12-13-autobus-one-kit-stage-0.md), раздел «Global Constraints». Добавляется:

- Новые рантайм-зависимости только эти: `@maskito/core`, `@maskito/kit`, `@maskito/react`, `libphonenumber-js`, `@floating-ui/dom`.
- `libphonenumber-js/min` импортирует только папка `src/phone/`, кроме импорта типов. `PhoneInput` обращается к ней только через `import('#phone')`.
- `@maskito/react` импортирует только `src/internal/use-mask.ts`.
- У компонентов поверх `InputBase` нет своих стилей рамки, цвета и высоты.
- Каждое правило попадает в `docs/behavior/<имя>.md` до кода, номер правила стоит в начале названия теста. Общие правила SC лежат в `docs/behavior/fields.md`.
- У каждого компонента есть истории состояний из раздела 8 спека. Снимки они получают сами.
- **Порядок каждой задачи:** падающие тесты → код → `pnpm check` → Astra → разбор замечаний → показать владельцу без коммита → коммит в `stage-1` после «ок». Одна задача за раз.

## Review Focus

1. Сохранение раньше, чем загрузились правила номеров: на сервер уходит `+79123456789`, а не `89123456789` (задача 11, проверяется формой в задаче 15).
2. Сервер второй раз вернул тот же текст ошибки: подсветка появляется снова (задача 2).
3. Enter в числовом поле внутри формы: обработчик `submit` видит новое число (задача 7).
4. Значение с сервера не подходит маске или `allow`: первая правка не съедает остальные символы (задачи 4 и 5).
5. React StrictMode дважды подключает эффекты: набранный символ не обрабатывается дважды (задача 4).

## Что уже проверено до плана

| Факт | Следствие |
|---|---|
| Maskito 5.7 в управляемом поле React 19.3.1 верно ведёт набор, курсор, вставку и Ctrl+Z, если значение читать в `onInput` | `InputBase` слушает `onInput`, а `onChange` страницы просто передаёт дальше |
| `max` у `maskitoNumber` срабатывает при наборе: `150` сразу становится `100` | `min` и `max` в Maskito не передаём, границы при фиксации ставит кит |
| `maskitoNumber` в целом поле превращает правку `12,7` в `121` | `maximumFractionDigits` это большее из `decimals` и числа знаков у текущего значения |
| `maskitoNumber` читает вставку `1.234.567` как 1,23, а `1234,56 руб` как 123456 | Вставку целиком разбирает своя функция до Maskito |
| Maskito не трогает значение от страницы и при смене маски | MI-5 достаточно отключать маску, пока текст ей не подходит |
| `libphonenumber-js/min` при стране RU понимает `79123456789`, `89123456789`, `77011234567`, но не `375291234567` | PH-8 дописывает кит |
| `libphonenumber-js` форматирует Россию как `+7 912 345 67 89` | Вид `+7 912 345-67-89` для России задаёт кит |

## Карта файлов

| Путь | За что отвечает |
|---|---|
| `src/internal/field-frame.module.scss` | Рамка поля: фон, рамка, фокус, ошибка, недоступность, подсказка |
| `src/internal/input-base.tsx` | Рамка и `<input>`, место слева и справа, состояния, связь с `Field` |
| `src/internal/field-context.ts` | Контекст поля и хук `useFieldControl` |
| `src/internal/use-controllable-value.ts` | `value` / `defaultValue` / `onValueChange` |
| `src/internal/use-mask.ts` | Единственное место, где подключён Maskito |
| `src/internal/masks.ts` | Маски для `allow` и `mask` |
| `src/internal/number/number.ts`, `number-mask.ts` | Разбор, округление, шаг, показ числа; маска числа |
| `src/internal/popup.tsx` | Внутренняя панель |
| `src/phone/` | Правила номеров, вход `/phone` |
| `src/components/<имя>/` | Компонент, стили, истории, тесты |
| `scripts/import-flags.ts` | Картинка флагов и положения в ней |

Если файл с общими частями разрастётся, его делят в той же задаче.

---

### Task 1: Основа полей и `Input`

**Files:**
- Create: `src/internal/field-frame.module.scss`, `src/internal/input-base.tsx`, `src/internal/use-controllable-value.ts`, `src/components/input/{input.tsx,index.ts,input.stories.tsx}`, `docs/behavior/{fields.md,input.md}`
- Modify: `src/styles/tokens.css`, `src/styles/themes/classic.css`, `.storybook/themes/probe.css`, `tests/theme-contract.test.ts`, `src/messages/ru.ts`, `package.json`, `stand/{stand-case.ts,compare.ts,reference.ts,cases.tsx}`
- Test: `src/components/input/input.browser.test.tsx`

**Interfaces:**
- Produces:

```ts
// use-controllable-value.ts: undefined значит «не управляется»; одинаковое значение наружу не уходит (SC-6)
export function useControllableValue<T>(options: {
	value: T | undefined;
	defaultValue: T;
	onValueChange: ((value: T) => void) | undefined;
}): [value: T, setValue: (next: T) => void];

// input-base.tsx
export interface InputBaseProps extends Omit<ComponentPropsWithRef<'input'>, 'value' | 'defaultValue'> {
	text: string;
	onTextChange: (text: string) => void;
	invalid?: boolean | undefined;
	before?: ReactNode;
	after?: ReactNode;
}
export function InputBase(props: InputBaseProps): ReactNode;

// input.tsx
export interface InputProps extends Omit<ComponentPropsWithRef<'input'>, 'value' | 'defaultValue' | 'type'> {
	value?: string | null | undefined;
	defaultValue?: string | null | undefined;
	onValueChange?: ((value: string) => void) | undefined;
	type?: 'text' | 'search' | 'tel' | undefined;
	invalid?: boolean | undefined;
}
```

- `className` попадает на рамку, остальные пропсы и `ref` на `<input>`.

- [ ] **Step 1: Токены.** Добавить в `tokens.css`, `classic.css`, `probe.css` и в `baseTokens` теста контракта. Значения `classic`:

| Токен | `classic` |
|---|---|
| `--autobus-color-on-surface` | `#003f59` |
| `--autobus-color-placeholder` | `#00405a80` |
| `--autobus-color-field-focus` | `#5890ff` |
| `--autobus-color-selected`, `--autobus-color-on-selected` | `#6fbddd`, `#fff` |
| `--autobus-check-size`, `--autobus-check-radius` | `16px`, `3px` |
| `--autobus-field-label-width` | `calc(100% * 3 / 12)` |
| `--autobus-color-panel`, `--autobus-color-panel-hover` | `#eceef3`, `#55c5f3` |
| `--autobus-shadow-panel` | `0 8px 16px rgb(0 0 0 / 15%)` |

Сначала имена в `baseTokens`, `pnpm vitest run --project unit tests/theme-contract.test.ts`, ожидается падение «задаёт все базовые токены», затем значения, затем PASS.

- [ ] **Step 2: Алиасы и реестры.** Сейчас `#internal/*` подставляет только `.ts`. Добавить в `imports` `package.json`: `"#internal/*.scss": "./src/internal/*.scss"` и `"#internal/input-base": "./src/internal/input-base.tsx"`. `fields.md` с SC-1…SC-6, `input.md` с IN-1, IN-2, IN-3, IN-5. IN-4 добавит задача 4.

- [ ] **Step 3: Падающие тесты `input.browser.test.tsx`**

```tsx
test('SC-1: высота 30px, ширина по месту', …)            // контейнер 200px → рамка 200×30
test('SC-2: ошибка красит рамку и под фокусом', …)        // rgb(220, 53, 69) до и после фокуса, boxShadow 'none'
test('SC-3: недоступное не получает фокус, только для чтения получает', …)
test('SC-4: подсказка «Введите данные», проп важнее, пустая строка убирает', …)
test('SC-5: значение от страницы не вызывает onValueChange', …)   // rerender с другим value → 0 вызовов
test('SC-6: то же значение второй раз не уходит', …)
test('IN-1: onValueChange на каждое изменение', …)        // набор «абв» → 'а', 'аб', 'абв'
test('IN-2: null показан пустым, очищенное поле отдаёт пустую строку', …)
test('IN-3: пробелы по краям сохраняются', …)             // ' а ' → ' а '
test('IN-5: кнопки очистки нет', …)                       // type='search' тоже: ::-webkit-search-cancel-button не виден
test('тема меняет поле целиком', …)                       // classic → probe: фон, рамка, высота 48, радиус 22px, шрифт
test('defaultValue работает без value', …)
test('onChange и ref страницы работают', …)
```

Run: `pnpm vitest run --project browser src/components/input`. Expected: FAIL, модуля `./index` нет.

- [ ] **Step 4: Реализовать `useControllableValue`, рамку, `InputBase`, `Input`.** Ключ словаря `enterData: 'Введите данные'`. Рамка берёт состояния так же, как кнопка: локальные переменные, непересекающиеся условия. Внутренние отступы: `var(--autobus-space) * 3` по бокам. Текст `--autobus-color-on-surface`, подсказка `--autobus-color-placeholder` с `opacity: 1`.

- [ ] **Step 5: Стенд.** В `StandCase` появляется `target: { reference: string; kit: string }`: селектор измеряемого элемента вместо жёсткого `button`. Поле добавить и в `reference.ts`, и в тип `window.standCases`: `compare.ts` получает список оттуда. Случаи `input`, `input-invalid`, `input-disabled`, состояния `normal`, `focus`. Принятое отличие одно: высота.

- [ ] **Step 6: Истории** `Base`, `Empty`, `Invalid`, `Disabled`, `ReadOnly`, `Password`.

- [ ] **Step 7: Проверить.** `pnpm check && pnpm stand:check`. Expected: exit 0, «Расхождений нет». После вычитки: `git commit -m "feat: основа полей и Input"`.

---

### Task 2: `Field`

**Files:**
- Create: `src/internal/field-context.ts`, `src/components/field/{field.tsx,field.module.scss,index.ts,field.stories.tsx}`, `docs/behavior/field.md`
- Modify: `src/internal/{input-base.tsx,use-controllable-value.ts,kit-context.ts}`, `src/components/kit-provider/{kit-provider.tsx,index.ts,kit-provider.browser.test.tsx}`, `docs/behavior/fields.md`
- Test: `src/components/field/field.browser.test.tsx`

**Interfaces:**
- Consumes: `InputBase`, `Input`.
- Produces:

```ts
// field-context.ts
export interface FieldContextValue {
	labelId: string;
	invalid: boolean;
	/** Публичное значение изменилось: поле вызывает onErrorClear, если есть ошибка. */
	onEdit: () => void;
}
export const FieldContext: Context<FieldContextValue | null>;
/** Без Field возвращает только собственный invalid. Явные aria-label и aria-labelledby не заменяет. */
export function useFieldControl(props: {
	invalid?: boolean | undefined;
	'aria-label'?: string | undefined;
	'aria-labelledby'?: string | undefined;
}): { invalid: boolean; labelledBy: string | undefined };

// field.tsx
export const Field: { Root; Label; Control; Error };
export interface FieldRootProps {
	error?: string | null | undefined;
	required?: boolean;
	onErrorClear?: () => void;
	/** Ширина подписи в колонках из 12 для этой строки. */
	labelColumns?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
	children: ReactNode;
}
```

- `KitProvider` получает `labelTag?: LabelTag`, где `LabelTag = 'span' | 'div' | 'label'`, тип экспортируется из `/kit-provider`, по умолчанию `span`. Контекст кита становится объектом `{ translate, labelTag }`, хуки `useTranslate()` и `useLabelTag()`.
- `onEdit()` вызывает только `useControllableValue`, сразу после `onValueChange`. Так ни один контрол его не забудет, а набор и расстановка пробелов ошибку не снимают: число снимает её при фиксации, телефон при новом номере.

- [ ] **Step 1: Реестр `field.md`** с FD-1…FD-6, в `fields.md` добавить SC-7.

- [ ] **Step 2: Падающие тесты**

```tsx
test('FD-1: ошибка подсвечивает оба контрола внутри, текст виден только с Field.Error', …)
test('FD-2: правка при ошибке вызывает onErrorClear после onValueChange, без ошибки не вызывает', …)
test('FD-2: та же ошибка второй раз снова подсвечивает', …)  // 'Текст' → undefined → 'Текст'
test('FD-3: required рисует звёздочку и не запрещает пустое значение', …)
test('FD-4: подпись 3 колонки, переменная формы, labelColumns важнее', …) // форма 600px: 150 → 200 (4/12) → 250 (labelColumns={5})
test('FD-5: клик по подписи ставит фокус в первый контрол', …)
test.each(['span', 'div', 'label'])('SC-7: подпись тегом %s выглядит и работает одинаково', …) // без KitProvider тег span
test('FD-6: без подписи контрол на всю ширину', …)          // 600px
test('имя контрола берётся из подписи, свой aria-label важнее', …) // getByRole('textbox', { name: 'Цена' })
test('пустая строка и null это не ошибка', …)
```

Run: `pnpm vitest run --project browser src/components/field`. Expected: FAIL, модуля нет.

- [ ] **Step 3: Реализовать.** Части и `Root` в одном файле. `labelColumns` ставит на корень `--autobus-field-label-width: calc(100% * N / 12)`. FD-5: `Label` ищет в `Field.Control` первый `input, textarea, button`, который доступен, и вызывает `focus()`; клика по нему не делает. Звёздочка: цвет `--autobus-color-error`.

- [ ] **Step 4: Истории** `Base`, `Required`, `WithError`, `Widths`, `WithoutLabel`.

- [ ] **Step 5: Проверить.** `pnpm check`. Expected: exit 0. Коммит: `feat: Field`.

---

### Task 2а: `PasswordInput`

Добавлена владельцем 2026-12-14, стоит перед `TextArea`.

**Files:**
- Create: `src/components/password-input/{password-input.tsx,password-input.module.scss,index.ts,password-input.stories.tsx}`, `src/icons/{eye-icon.ts,eye-slash-icon.ts}`, `docs/behavior/password-input.md`
- Modify: `src/internal/use-controllable-value.ts`, `src/components/input/{input.tsx,input.stories.tsx,input.browser.test.tsx}`, `src/messages/ru.ts`
- Test: `src/components/password-input/password-input.browser.test.tsx`

**Interfaces:**
- Produces: `PasswordInput` с пропсами `Omit<InputProps, 'type' | 'allow'>`; внутренний `useTextValue({ value, defaultValue, onValueChange })`, в котором `null` это пустой текст. Его же берёт `Input`, а дальше `TextArea` и `MaskedInput`. Из `Input` уходит `type='password'`.

- [ ] **Step 1: Реестр** с PW-1…PW-4, иконки `pnpm icons:import eye eye-slash`, ключи словаря `showPassword: 'Показать пароль'`, `hidePassword: 'Скрыть пароль'`.
- [ ] **Step 2: Падающие тесты** по одному на правило, плюс: общие правила значений (SC-5, IN-2) действуют и здесь; тема меняет кнопку вместе с полем.
- [ ] **Step 3: Реализовать.** Кнопка стоит в месте `after` у `InputBase`, ширина равна высоте контрола.
- [ ] **Step 4: Истории** `Base`, `Empty`, `Invalid`, `Disabled`, `ReadOnly`. `pnpm check`. Коммит: `feat: PasswordInput`.

---

### Task 3: `TextArea`

**Files:**
- Create: `src/components/text-area/{text-area.tsx,text-area.module.scss,index.ts,text-area.stories.tsx}`, `docs/behavior/text-area.md`
- Modify: `stand/cases.tsx`
- Test: `src/components/text-area/text-area.browser.test.tsx`

**Interfaces:**
- Consumes: рамка из `field-frame.module.scss`, `useFieldControl`, `useControllableValue`.
- Produces: `TextArea` с пропсами `value`, `defaultValue`, `onValueChange`, `invalid`, `rows = 3`, `resize: 'vertical' | 'none' = 'vertical'`, остальное на `<textarea>`.

- [ ] **Step 1: Реестр** с TA-1…TA-3.
- [ ] **Step 2: Падающие тесты**

```tsx
test('TA-1: три строки, тянется только по вертикали', …)     // rows 3, resize 'vertical'; resize='none' → 'none'
test('TA-2: Enter переносит строку и не отправляет форму', …) // 'а\nб', onSubmit 0 вызовов
test('TA-3: длинный текст прокручивается внутри', …)          // scrollHeight > clientHeight, высота рамки прежняя
test('общие правила полей действуют и здесь', …)             // SC-2, SC-4, SC-5, IN-2, IN-3 одним набором проверок
```

- [ ] **Step 3: Реализовать, случай в стенд, истории** `Base`, `Empty`, `Invalid`, `Disabled`, `ReadOnly`, `LongText`.
- [ ] **Step 4: Проверить.** `pnpm check && pnpm stand:check`. Коммит: `feat: TextArea`.

---

### Task 4: Maskito и `allow` у `Input`

**Files:**
- Create: `src/internal/use-mask.ts`, `src/internal/masks.ts`
- Modify: `package.json`, `vitest.config.ts` (`optimizeDeps.include`), `src/internal/input-base.tsx`, `src/components/input/{input.tsx,input.stories.tsx}`, `docs/behavior/input.md`
- Test: `src/components/input/input.browser.test.tsx`

**Interfaces:**
- Produces:

```ts
// use-mask.ts
export type Mask = MaskitoOptions;
/** null отключает маску. Объект маски держать стабильным: новый подключает Maskito заново. */
export function useMask(mask: Mask | null): RefCallback<HTMLInputElement>;

// masks.ts
export function allowMask(allow: RegExp, maxLength: number | undefined): Mask;
```

- `InputBase` получает проп `mask?: Mask | null`.
- `Input` получает `allow?: RegExp`. С `allow` `maxLength` на `<input>` не ставится, длину держит маска.

- [ ] **Step 1: Зависимости.** `pnpm add @maskito/core@^5.7.0 @maskito/kit@^5.7.0 @maskito/react@^5.7.0`.

- [ ] **Step 2: Падающие тесты**

```tsx
test('IN-4: неподходящие символы не вводятся', …)                  // allow={/\d/}: '1a2' → '12'
test('IN-4: из вставки лишнее выброшено, длина считается после', …) // maxLength 6: '12-34-56' → '123456'
test('IN-4: курсор не прыгает при правке в середине', …)           // '1234', курсор 2, ввод 'x9' → '12934', курсор 3
test('IN-4: флаги g и y не влияют', …)                             // allow={/\d/g}: '1234' → '1234'
test('IN-4: текст, который уже стоит, не чистится', …)             // value 'АБ-12', ввод '3' в конец → 'АБ-123'
test('отмена возвращает прошлый текст', …)                         // '123', Ctrl+Z → '12'
test('в StrictMode символ вводится один раз', …)                   // '1' → '1', один вызов onValueChange
```

Run: `pnpm vitest run --project browser src/components/input`. Expected: FAIL, символ `a` вводится.

- [ ] **Step 3: Реализовать.** `allowMask` это маска, которая пропускает любой текст, и `preprocessor`, который фильтрует только вводимые `data` и обрезает их до свободного места. Регулярное выражение пересоздаётся без `g` и `y`. Маску пересоздавать только при смене `allow.source`, `allow.flags` или `maxLength`: `allow={/\d/}` в JSX это новый объект на каждом рендере.

- [ ] **Step 4: Проверить.** `pnpm check`. Коммит: `feat: ограничение символов в Input`.

---

### Task 5: `MaskedInput`

**Files:**
- Create: `src/components/masked-input/{masked-input.tsx,index.ts,masked-input.stories.tsx}`, `docs/behavior/masked-input.md`
- Modify: `src/internal/masks.ts`
- Test: `src/internal/masks.test.ts`, `src/components/masked-input/masked-input.browser.test.tsx`

**Interfaces:**
- Consumes: `InputBase` с `mask`.
- Produces:

```ts
// masks.ts
/** null, если текст не подходит маске: тогда поле правится как обычное (MI-5). */
export function patternMask(pattern: string, text: string): Mask | null;
```

- `MaskedInput`: пропсы `InputProps` без `allow` и `type`, плюс `mask?: string`.

- [ ] **Step 1: Реестр** с MI-1…MI-6, раздел «Ошибки Kendo» из раздела 9 спека.

- [ ] **Step 2: Падающие тесты.** В Node: таблица знаков спека, `patternMask('\\0-00', …)` начинается с нуля как есть, `9`, `?`, `a`, `C` равны `0`, `L`, `A`, `&`; `#` принимает `+` и `-`; недописанный `'12-3'` подходит маске `'00-000/A'`, `'1234567890'` маске из девяти нулей не подходит. В браузере:

```tsx
test('MI-1: лишнее не вводится', …)                        // '000000000': '04a4b' → '044'
test('MI-2: постоянные знаки появляются сами', …)          // '00-000/A': '12345A' → '12-345/A'
test('MI-3: недописанное без пробелов в конце', …)         // '123' → '12-3'
test('MI-4: вставка с пробелами не теряет цифры', …)       // '044 525 225' → '044525225'
test('MI-5: значение от страницы не обрезается первой правкой', …) // '1234567890', замена первой цифры на 9 → '9234567890'
test('MI-5: смена маски не меняет текст и не вызывает onValueChange', …)
test('MI-5: текст снова подошёл, маска действует', …)      // удалили лишнюю цифру, 'a' не вводится
test('MI-6: без маски обычное поле', …)
```

- [ ] **Step 3: Реализовать.** Маска Maskito это массив из регулярных выражений и постоянных знаков. Подходит ли текст, проверяется по его началу: символ на каждом месте подходит своему знаку, длина не больше маски.
- [ ] **Step 4: Истории** `Base`, `WithSeparators`, `Empty`, `Invalid`, `Disabled`, `ReadOnly`.
- [ ] **Step 5: Проверить.** `pnpm check`. Коммит: `feat: MaskedInput`.

---

### Task 6: Числа без React

**Files:**
- Create: `src/internal/number/number.ts`
- Test: `src/internal/number/number.test.ts`

**Interfaces:**
- Produces:

```ts
export interface NumberFormat { group: string; decimal: string }
export const defaultNumberFormat: NumberFormat;            // { group: ' ', decimal: ',' }

/** Первое число из текста в виде '-1234.56' или null. Правила 1–4 под NI-6. */
export function parsePastedNumber(text: string): string | null;
/** Половина от нуля, без двоичной погрешности. */
export function roundNumber(value: number, decimals: number): number;
/** Округление, потом границы. null остаётся null. */
export function commitNumber(value: number | null, options: { decimals: number; min?: number; max?: number }): number | null;
export function stepNumber(value: number | null, delta: number, options: { min?: number; max?: number }): number;
/** Дробных знаков не меньше minFraction, лишние знаки значения видны все. */
export function formatNumber(value: number, options: { minFraction: number; grouping: boolean; format: NumberFormat }): string;
export function countFraction(value: number): number;
```

- [ ] **Step 1: Падающие тесты**

```ts
test.each([
	['1 234,56', '1234.56'], ['1234.56', '1234.56'], ['1,234.56', '1234.56'], ['1.234,56', '1234.56'],
	['1234,56 руб', '1234.56'], ['1,234', '1.234'], ['1.234.567', '1234567'], ['1 234', '1234'],
	['12 34', '1234'], ['− 5', '-5'], ['цена 5 из 7', '5'], ['цена', null], ['', null], ['-', null]
])('вставка %s', …);

test.each([[1.005, 2, 1.01], [-1.005, 2, -1.01], [12.7, 0, 13], [0.5, 0, 1], [1e-7, 2, 0], [0.1 + 0.2, 2, 0.3]])('округление %d до %d', …);
test('сначала округление, потом граница', …);      // 99.996, decimals 2, max 100 → 100; 0.4, decimals 0, min 1 → 1
test('шаг без двоичной погрешности', …);           // 0.2 + 0.1 → 0.3; null + 1 → 1; 10 + 1, max 10 → 10
test('показ', …);                                  // 1234.5, minFraction 2 → '1 234,50'; 12.7, minFraction 0 → '12,7'; 1e-7 → '0,0000001'; 1e-21 виден весь
```

Run: `pnpm vitest run --project unit src/internal/number`. Expected: FAIL, модуля нет.

- [ ] **Step 2: Реализовать.** Округление, шаг и показ работают с десятичной записью числа, а не с умножением на степень десяти. Экспоненту из `String(value)` разворачивает своя функция: `toLocaleString` с 20 знаками превращает `1e-21` в ноль. При вставке сначала выбрасываются все пробелы, потом берётся первое число.
- [ ] **Step 3: Проверить.** `pnpm check`. Коммит: `feat: разбор и округление чисел`.

---

### Task 7: `NumericInput`

**Files:**
- Create: `src/internal/number/number-mask.ts`, `src/components/numeric-input/{numeric-input.tsx,index.ts,numeric-input.stories.tsx}`, `docs/behavior/numeric-input.md`
- Modify: `src/internal/kit-context.ts`, `src/components/kit-provider/{kit-provider.tsx,kit-provider.browser.test.tsx}`, `stand/cases.tsx`
- Test: `src/components/numeric-input/numeric-input.browser.test.tsx`

**Interfaces:**
- Consumes: функции задачи 6, `InputBase` с `mask`.
- Produces: `KitProvider` получает `numberFormat?: NumberFormat`, тип экспортируется из `/kit-provider`. В контекст кита добавляются `locale` и `numberFormat`, к хукам `useNumberFormat()` и `useLocale()`: язык нужен списку стран в задаче 13. `NumericInput` с пропсами из таблицы спека.

- [ ] **Step 1: Реестр** с NI-1…NI-14, раздел «Ошибки Kendo» из раздела 9 спека.

- [ ] **Step 2: Падающие тесты.** Пробел в ожиданиях неразрывный.

```tsx
test('NI-1: пробелы во время набора, нули после ухода', …)   // decimals 2: '1234,5' → '1 234,5' → уход '1 234,50'
test('NI-2: Tab выделяет всё, клик ставит курсор', …)
test('NI-3: 12,7 в целом поле видно целиком, уход без правки событий не даёт', …)
test('NI-3: исправленное округляется при уходе', …)          // 12,7 → 12,8 → onValueChange(13)
test('NI-4: минуса нет при min 0, разделителя нет при decimals 0, третий знак не вводится', …)
test('NI-5: точка становится запятой', …)                    // '12.5' → '12,5', onValueChange(12.5)
test.each([['1 234,56'], ['1234.56'], ['1,234.56'], ['1234,56 руб']])('NI-6: вставка %s', …) // 1234.56
test('NI-6: текст без числа ничего не меняет', …)
test('NI-6: вставка в середину добавляет цифры', …)        // '12|34', вставка '9' → '12 934'; вставка '5 руб' → '12 534'
test('NI-7: шестнадцатая цифра не вводится', …)
test('NI-8: одно событие на уход или Enter', …)              // набор 150, Enter, уход → [[150]]
test('NI-8: submit по Enter и клик по кнопке видят новое число', …) // форма отправляет 150 в обоих случаях
test('NI-9: округление вставки', …)                          // '1,005' → 1.01; '-1,005' → -1.01
test('NI-10: граница только при фиксации', …)                // min 10: набор '1', '15' виден; уход с '5' → 10
test('NI-11: пусто и одинокий минус дают null, запятая даёт «0,»', …)
test('NI-12: стрелки меняют на step, наружу при уходе', …)   // step 0.1 из 0.2 → 0.3
test('NI-13: колесо не меняет число', …)
test('NI-14: новое значение от страницы заменяет набранное, прежнее нет', …)
test('FD-2: ошибка поля снимается при фиксации, а не при наборе', …)
test('suffix виден всегда, стереть его нельзя', …)           // '15 %', Backspace в конце → '1 %'
test('формат из KitProvider и из пропа', …)                  // { group: ',', decimal: '.' } → '1,234.5'; проп важнее
```

Run: `pnpm vitest run --project browser src/components/numeric-input`. Expected: FAIL, модуля нет.

- [ ] **Step 3: Реализовать.** Черновик это строка в состоянии поля, он живёт от первой правки до фиксации. `numberMask` собирает `maskitoNumber` без `min` и `max` и добавляет перед ним разбор вставки и предел 15 цифр. Вставка в пустое поле или поверх всего текста разбирается как число целиком, в остальных случаях в выделение попадают только цифры. Вставка с лишними знаками показывается целиком и округляется при фиксации. Фиксация при `Enter` идёт в `keydown`, до отправки формы. Если число не изменилось, черновик просто сбрасывается.
- [ ] **Step 4: Стенд и истории** `Base`, `Money`, `Percent`, `Year`, `Empty`, `Invalid`, `Disabled`, `ReadOnly`.
- [ ] **Step 5: Проверить.** `pnpm check && pnpm stand:check`. Коммит: `feat: NumericInput`.

---

### Task 8: `Checkbox`

**Files:**
- Create: `src/internal/{check-mark.module.scss,check-caption.tsx}`, `src/components/checkbox/{checkbox.tsx,index.ts,checkbox.stories.tsx}`, `docs/behavior/checkbox.md`
- Modify: `package.json` (алиас `"#internal/check-caption": "./src/internal/check-caption.tsx"`), `docs/classic-measurements.md`, `stand/cases.tsx`
- Test: `src/components/checkbox/checkbox.browser.test.tsx`

**Interfaces:**
- Consumes: `useControllableValue`, `useFieldControl` (берёт только `invalid`, имя от подписи поля не берёт).
- Produces: `Checkbox` с `checked`, `defaultChecked`, `onCheckedChange(checked: boolean)`, `invalid`, `children`, остальное на `<input type="checkbox">`. Стили квадрата и подписи общие с радио.
- `src/internal/check-caption.tsx`: подпись, общая с радио. Тег из `useLabelTag()`, `<input>` стоит рядом, а не внутри: иначе с тегом `label` один клик переключил бы дважды. Клик вызывает `input.click()`, кроме клика по ссылке или кнопке внутри подписи. Отступ до квадрата входит в подпись, чтобы промежуток тоже нажимался.

- [ ] **Step 1: Снять замеры** по образцу этапа 0: флажок и радио в покое, наведении, фокусе, отмеченные, недоступные, с ошибкой. Дописать в `classic-measurements.md`.
- [ ] **Step 2: Падающие тесты**

```tsx
test.each(['span', 'div', 'label'])('CH-1: клик по подписи тегом %s и пробел переключают один раз', …)
test('ссылка внутри подписи флажок не переключает', …)
test('CH-2: без подписи квадрат 16px', …)
test('CH-3: длинная подпись переносится, квадрат у первой строки', …)
test('SC-2: ошибка красит рамку квадрата', …)
test('SC-5: значение от страницы событий не вызывает', …)
test('внутри Field: правка вызывает onErrorClear, имя остаётся своим', …)
```

- [ ] **Step 3: Реализовать, стенд, истории** `Base`, `Checked`, `WithoutLabel`, `LongLabel`, `Invalid`, `Disabled`.
- [ ] **Step 4: Проверить.** `pnpm check && pnpm stand:check`. Коммит: `feat: Checkbox`.

---

### Task 9: `RadioGroup`

**Files:**
- Create: `src/components/radio-group/{radio-group.tsx,radio-group.module.scss,index.ts,radio-group.stories.tsx}`, `docs/behavior/radio-group.md`
- Modify: `stand/cases.tsx`
- Test: `src/components/radio-group/radio-group.browser.test.tsx`, `radio-group.types.test.tsx`

**Interfaces:**
- Consumes: `check-mark.module.scss`, `check-caption.tsx`, `useControllableValue`, `useFieldControl`.
- Produces: `RadioGroup.Root<T extends string | number>` с `value?: T | null`, `defaultValue`, `onValueChange(value: T)`, `disabled`, `invalid`; `RadioGroup.Item` с `value: string | number`, `disabled`, `children`. Имя группы даёт `useId()`.

- [ ] **Step 1: Падающие тесты**

```tsx
test('RG-1: повторный клик выбор не снимает, null снимает', …)
test('RG-2: стрелки выбирают соседний доступный, Tab один раз', …)
test('RG-2: стрелки в соседнем числовом поле вариант не меняют', …)
test('RG-3: недоступны группа и отдельный вариант', …)
test('RG-4: две группы не мешают друг другу', …)
test('RG-5: варианты столбцом', …)
test('числовое значение возвращается числом', …)          // value={2} → onValueChange(2), не '2'
test('группа получает имя от подписи Field, варианты сохраняют свои', …)
```

В тесте типов: `onValueChange` у `value: 'a' | 'b'` получает `'a' | 'b'`.

- [ ] **Step 2: Реестр с RG-1…RG-5, реализация, стенд, истории** `Base`, `WithInput`, `Empty`, `Invalid`, `Disabled`.
- [ ] **Step 3: Проверить.** `pnpm check && pnpm stand:check`. Коммит: `feat: RadioGroup`.

---

### Task 10: `ButtonGroup`

**Files:**
- Create: `src/components/button-group/{button-group.tsx,button-group.module.scss,index.ts,button-group.stories.tsx}`, `docs/behavior/button-group.md`
- Modify: `src/components/button/button.module.scss`, `stand/cases.tsx`
- Test: `src/components/button-group/button-group.browser.test.tsx`, `button-group.types.test.tsx`

**Interfaces:**
- Consumes: `Button`, `useControllableValue`, `useFieldControl`.
- Produces: `ButtonGroup.Root<T extends string | number>`: без `multiple` `value?: T | null`, `onValueChange(value: T)`; с `multiple` `value?: readonly T[]`, `onValueChange(value: T[])`. `ButtonGroup.Item`: пропсы `Button` без `as` и `variant`, плюс `value`.
- `Item` рисует `Button` с `aria-pressed`. `button.module.scss` получает цвета выбранной кнопки по `aria-pressed="true"` из токенов `selected` и `on-selected`.

- [ ] **Step 1: Падающие тесты**

```tsx
test('BG-1: одна рамка между соседями, скруглены только края', …)
test('BG-2: выбранная выделена цветом', …)                  // rgb(111, 189, 221)
test('BG-3: повторный клик выбор не снимает', …)
test('BG-4: multiple отдаёт значения в порядке кнопок', …)  // клики 3, 1 → [1, 3]
test('BG-5: Tab по каждой кнопке, стрелки по кругу без выбора, пробел и Enter выбирают', …)
test('BG-6: onClick на каждый клик, preventDefault отменяет выбор', …)
test('BG-7: стрелки пропускают недоступные', …)
test('BG-8: фокус с клавиатуры виден и у выбранной, после клика мышью его нет', …)
test('SC-2: ошибка красит рамку группы', …)
test('внутри формы кнопки её не отправляют', …)
```

- [ ] **Step 2: Реестр с BG-1…BG-8, реализация, стенд, истории** `Single`, `Multiple`, `WithIcons`, `Empty`, `Invalid`, `Disabled`. Порядок значений в BG-4 берётся из порядка кнопок в DOM.
- [ ] **Step 3: Проверить.** `pnpm check && pnpm stand:check`, тесты `Button` прежние. Коммит: `feat: ButtonGroup`.

---

### Task 11: Правила телефонных номеров

**Files:**
- Create: `src/phone/{phone.ts,index.ts}`
- Modify: `package.json` (зависимость, `exports["./phone"]`, `imports["#phone"]`)
- Test: `src/phone/phone.test.ts`

**Interfaces:**
- Produces:

```ts
export type PhoneCountry = Lowercase<CountryCode>;         // тип из libphonenumber-js

// публичное, /phone
/** null, если длина не подходит стране. */
export function parsePhone(value: string, defaultCountry?: PhoneCountry): { number: string; country: PhoneCountry } | null;
/** '+7 912 345-67-89'. Что не разобрал, возвращает как было. */
export function formatPhone(value: string): string;

// внутреннее, для PhoneInput
export interface PhoneReading { number: string; country: PhoneCountry; possible: boolean }
export function readPhone(text: string, country: PhoneCountry): PhoneReading;
/** Текст по ходу набора, в той записи, в какой его набирают. */
export function formatTyping(text: string, country: PhoneCountry): string;
export function extractPhone(text: string): string;
export function changeCountry(text: string, from: PhoneCountry, to: PhoneCountry): string;
export function phoneCountries(locale: string): { code: PhoneCountry; name: string; englishName: string; callingCode: string }[];
```

`src/phone/index.ts` экспортирует всё: `PhoneInput` берёт внутренние функции через `import('#phone')`. В README описаны только `parsePhone` и `formatPhone`.

- [ ] **Step 1:** `pnpm add libphonenumber-js@^1.13.18`, `libphonenumber-js/min` в `optimizeDeps.include`.
- [ ] **Step 2: Падающие тесты**

```ts
test.each([
	['79123456789', 'ru', '+79123456789', 'ru'], ['89123456789', 'ru', '+79123456789', 'ru'],
	['9123456789', 'ru', '+79123456789', 'ru'], ['+7 (912) 345-67-89', 'ru', '+79123456789', 'ru'],
	['77011234567', 'ru', '+77011234567', 'kz'], ['375291234567', 'ru', '+375291234567', 'by'],
	['0501234567', 'ae', '+971501234567', 'ae'], ['88005553535', 'ru', '+78005553535', 'ru'], ['+1', 'ru', '+1', 'us'], ['+7', 'kz', '+7', 'kz'],
	['912', 'ru', '+7912', 'ru'], ['', 'ru', '', 'ru'], ['+', 'ru', '', 'ru']
])('%s при стране %s', …);                                 // readPhone: number, country

test('лишние цифры остаются, номер невозможен', …);        // '+791234567890123' → тот же number, possible false, parsePhone null
test('parsePhone принимает любую запись', …);              // '8 (912) 345-67-89' → { number: '+79123456789', country: 'ru' }; '+84901234567' → country 'vn'; '912' → null; '' → null
test('вставка с текстом и добавочным', …);                 // 'тел. 89123456789 доб. 12' → '89123456789'
test('смена страны', …);                                   // '+79123456789' ru→by → '+3759123456789'; '' → ''
test('показ', …);                                          // '79123456789' → '+7 912 345-67-89'; '+375291234567' → '+375 29 123 45 67'; 'abc' → 'abc'
test('страны на языке приложения', …);                     // ru: Беларусь, Belarus, 375; длина списка больше 240
test('код страны, которого нет в Intl, не роняет список', …);
```

Run: `pnpm vitest run --project unit src/phone`. Expected: FAIL, модуля нет.

- [ ] **Step 3: Реализовать `readPhone` в таком порядке:**
  1. Оставить цифры и плюс в начале.
  2. Есть плюс: номер это плюс и цифры.
  3. Нет плюса: прочитать для выбранной страны с учётом внутреннего префикса. Длина возможна: взять.
  4. Иначе прочитать те же цифры с плюсом. Длина возможна: взять.
  5. Иначе вернуться к чтению из пункта 3.
  6. Страна: та, что определила библиотека; если не определила, выбранная, когда код её; иначе главная страна кода.

- [ ] **Step 4: Проверить.** `pnpm check`. Коммит: `feat: правила телефонных номеров`.

---

### Task 12: Внутренняя панель

**Files:**
- Create: `src/internal/{popup.tsx,popup.module.scss}`
- Modify: `package.json`
- Test: `src/internal/popup.browser.test.tsx`

**Interfaces:**
- Produces:

```ts
export const PopupCloseReason = { Escape: 'escape', Outside: 'outside', Tab: 'tab' } as const;
export type PopupCloseReason = typeof PopupCloseReason[keyof typeof PopupCloseReason];
export interface PopupProps {
	anchorRef: RefObject<HTMLElement | null>;
	onClose: (reason: PopupCloseReason) => void;
	className?: string;
	children: ReactNode;
}
/** Открыта, пока отрисована. */
export function Popup(props: PopupProps): ReactNode;
```

- [ ] **Step 1:** `pnpm add @floating-ui/dom@^1`, алиас `"#internal/popup": "./src/internal/popup.tsx"`, пакет в `optimizeDeps.include`.
- [ ] **Step 2: Падающие тесты:** панель видна поверх родителя с `overflow: hidden`; стоит под якорем, а у нижнего края окна над ним; остаётся у якоря при прокрутке родителя; Esc, клик мимо и Tab вызывают `onClose` со своей причиной; клик по якорю и внутри панели нет; цвета берутся из токенов панели.
- [ ] **Step 3: Реализовать.** `popover="manual"` и `showPopover()` в layout-эффекте, положение `computePosition` с `flip`, `shift`, слежение `autoUpdate`, стратегия `fixed`.
- [ ] **Step 4: Проверить.** `pnpm check`. Коммит: `feat: внутренняя панель`.

---

### Task 13: `PhoneInput`

**Files:**
- Create: `scripts/import-flags.ts`, `src/components/phone-input/{phone-input.tsx,country-list.tsx,phone-input.module.scss,flags.module.scss,flags.webp,flags@2x.webp,index.ts,phone-input.stories.tsx}`, `docs/behavior/phone-input.md`
- Modify: `package.json`, `NOTICE`, `src/messages/ru.ts`, `tests/visual/stories.visual.test.tsx`
- Test: `src/components/phone-input/phone-input.browser.test.tsx`

**Interfaces:**
- Consumes: `InputBase` (`before`, `mask`), `Popup`, `import('#phone')`.
- Produces: `PhoneInput` с пропсами из таблицы спека, тип `PhoneCountry` через `import type`. Ключи словаря: `findCountry: 'Найти страну'`, `selectCountry: 'Выбрать страну'`; пустой поиск показывает `noData`.

- [ ] **Step 1: Флаги.** `pnpm add -D intl-tel-input@29.5.13`. Скрипт `flags:import` копирует обе картинки и собирает `flags.module.scss` с положением каждой страны через `data-country`. В `NOTICE` пункт 3: источник, авторские права, текст MIT.

- [ ] **Step 2: Падающие тесты.** Управляемое поле, страница возвращает значение обратно.

```tsx
test('PH-1: наружу номер с плюсом, пустое поле отдаёт пустую строку', …) // '89123456789' → последнее '+79123456789'
test('PH-3: недописанный номер уходит сразу, пробелы и уход с поля событий не дают', …) // '+7912'
test('PH-2: значение в любой записи показано, события нет', …)    // '79123456789' → '+7 912 345-67-89'
test('PH-4: лишние цифры не пропадают', …)
test('PH-5: буквы не вводятся, из вставки берётся номер', …)
test('PH-6: курсор остаётся у своей цифры', …)                    // '+7 912 345-67-89', удалить 2 → ввод 5 → '+7 915 345-67-89'
test('PH-7: номер без кода относится к выбранной стране', …)       // '9123456789'
test('PH-8: код страны без плюса понимается', …)                  // '79123456789', '375291234567'
test('PH-9: после ухода полная запись, события нет', …)
test('PH-10: флаг следует за номером', …)                         // '+375' → by; '+7701' → kz; '+7' при kz остаётся kz
test('PH-11: выбор страны меняет код, в пустом поле события нет', …)
test('PH-12: в списке флаг, название и код, открыт на выбранной стране', …)
test('PH-13: поиск по названию, коду и по-английски', …)          // 'бел', 'bela', 'by', '375'
test('PH-13: названия стран на языке KitProvider', …)             // locale='en' → 'Belarus'
test('PH-14: клавиатура списка, Enter не отправляет форму', …)
test('PH-15: подсказка', …)                                       // ru → '+7 912 345-67-89', by → '+375'
test('PH-16: возврат того же значения не трогает текст и курсор', …)
test('PH-17: недоступное и только для чтения', …)
test('PH-18: до загрузки уходит набранное, после загрузки номер', …) // загрузка задержана: '89123456789', затем одно событие '+79123456789'
test('PH-18: файл не загрузился, поле работает, фокус пробует снова', …)
test('PH-18: значение от страницы после загрузки события не даёт', …)
test('FD-2: ошибку снимает новый номер, а не расстановка пробелов', …)
```

Загрузку подменяет внутренний проп `loadRules`, который в `index.ts` не экспортируется: `PhoneInput` это обёртка над `PhoneInputBase` с `() => import('#phone')`.

Run: `pnpm vitest run --project browser src/components/phone-input`. Expected: FAIL, модуля нет.

- [ ] **Step 3: Реализовать.** Обещание загрузки одно на модуль, после сбоя сбрасывается. Страна живёт в состоянии поля. Набор ведёт `useMask` с `formatTyping` в `postprocessor`, курсор считается по числу цифр слева.
- [ ] **Step 4: Истории** `Base`, `Empty`, `OtherCountry`, `Invalid`, `Disabled`, `ReadOnly`, `OpenList`. Снимки сейчас не выполняют `play`, а у кнопки он кликает и испортил бы снимок. Поэтому в `stories.visual.test.tsx` `play` выполняется только у историй с `parameters: { screenshot: { play: true } }`, такая одна. Рамка этой истории 360×400, чтобы панель попала в кадр. Перед снимками тест ждёт `import('#phone')`, иначе в кадр попадёт номер до загрузки правил.
- [ ] **Step 5: Проверить.** `pnpm check`. Коммит: `feat: PhoneInput`.

---

### Task 14: Режим просмотра

Добавлена 2026-12-14. Стоит после контролов: ей нужны формат числа из задачи 6 и формат номера из задачи 11.

**Files:**
- Modify: `src/components/field/{field.tsx,field.module.scss,index.ts,field.stories.tsx,field.browser.test.tsx}`, `src/internal/field-context.ts`, `docs/behavior/field.md`, `src/components/numeric-input/index.ts`, `src/phone/index.ts`

**Interfaces:**
- Produces: `Field.Mode` с пропсом `editing: boolean`, `Field.Value`, проп `editing?: boolean` у `Field.Root`. Наружу: `formatNumber` из `/numeric-input`, `formatPhone` из `/phone`.

- [ ] **Step 1: Реестр** с FD-7…FD-10.
- [ ] **Step 2: Падающие тесты** по одному на правило. FD-7 проверяет, что второй части в DOM нет. FD-9 сравнивает высоту строки с `Input` в двух режимах: 30 и 30 в `classic`, 48 и 48 в `probe`.
- [ ] **Step 3: Реализовать.** Отдельный контекст `FieldModeContext` со значением по умолчанию `true`, `Root` кладёт итоговый режим в контекст поля.
- [ ] **Step 4: История** `ViewMode`: три строки, значение-ссылка, кнопка «Править». `pnpm check`. Коммит: `feat: режим просмотра у Field`.

---

### Task 15: Приёмка этапа

**Files:**
- Create: `src/stories/form.stories.tsx`, `src/stories/form.browser.test.tsx`, `src/stories/field-family.browser.test.tsx`
- Create: `tests/consumer/template/src/form.tsx`
- Modify: `tests/consumer/template/{vite.config.ts,src/main.tsx,src/types.tsx}`, `tests/consumer/check.ts`, `README.md`, `package.json`

- [ ] **Step 1: Форма из всех контролов**, с режимом просмотра. Данные вымышленные, сервер поддельный. Тест: сохранить пустую форму → пришли ошибки → подсветились все → исправить одно поле, снялась одна → сохранить → та же ошибка подсветилась снова. Отдельно: набрать телефон и сразу сохранить, отправлен `+79123456789`.
- [ ] **Step 2: Семья полей.** Тест рисует `Input`, `PasswordInput`, `NumericInput`, `MaskedInput`, `PhoneInput`, `TextArea` и сравнивает у рамок фон, цвет и ширину рамки, радиус, шрифт, цвет текста между собой: в `classic`, в `probe`, под фокусом, с ошибкой, недоступными. Высоту сравнивает у всех, кроме `TextArea`.
- [ ] **Step 3: Пробный потребитель.** Истории в пакет не входят, поэтому у него своя короткая форма `form.tsx` из публичных импортов, со всеми контролами этапа. `check.ts` дополнительно проверяет: код `libphonenumber-js` лежит в отдельном файле сборки, а не в главном (`vite.config.ts` пишет в `modules.json` ещё и имя файла); телефон на странице принимает `89123456789` в сборке и в dev; React в сборке один; типы проходят на TypeScript 6.0 и 5.9. Run: `pnpm test:consumer`. Expected: exit 0.
- [ ] **Step 4: README.** Таблица компонентов, пример формы, `numberFormat`, `labelTag`, `parsePhone` при сохранении, ширина подписи, режим просмотра.
- [ ] **Step 5: Полный прогон.** `pnpm check && pnpm stand:check && pnpm test:consumer && pnpm storybook:build`. Expected: exit 0.
- [ ] **Step 6: Публикация, только после «ок» владельца.** По порядку:
  1. Отправить `stage-1`, запустить на ней `update-screenshots.yml`, скачать архив, просмотреть снимки, закоммитить и отправить.
  2. Открыть PR в `master`: CI запускается только на PR и на `master`. Дождаться зелёного.
  3. Коммит `release: v0.2.0` с версией в `package.json`, влить PR, поставить и отправить тег `v0.2.0`.

На настоящем Android поля проверяет владелец по опубликованному Storybook: в тестах такого устройства нет.
