# @stark/autobus-one-kit

UI-кит на React 19: исходники без сборки, темы на CSS-переменных, лицензия MIT.

Пакет в начале пути, версии до `1.0` могут ломать совместимость. Устройство и порядок работ описаны в [дизайн-документе](docs/superpowers/specs/2026-12-12-autobus-one-kit-umbrella-design.md).

Каталог компонентов: [Storybook](https://starkelessar.github.io/autobus-one-kit/).

## Подключение

1. Если проект ставит пакеты через npm 12 и новее, добавить в `.npmrc`:

   ```ini
   allow-git=root
   ```

2. Поставить кит по тегу. Этой же командой меняется версия: без `--allow-git=all` npm 12 отказывается сменить тег.

   ```bash
   npm install --allow-git=all "github:StarkElessar/autobus-one-kit#<тег>"
   ```

3. Кит приходит исходниками, его собирает сам проект. Нужны React 19, Vite, `sass-embedded`, TypeScript 5.9 или 6.0 с `vite/client` в `types` и одна настройка Vite:

   ```ts
   css: { modules: { localsConvention: 'camelCase' } }
   ```

   Кит не нужно добавлять в `optimizeDeps.exclude`: с ним не запустится dev-сервер.

4. Один раз подключить токены и тему, дальше импортировать по компоненту:

   ```tsx
   import '@stark/autobus-one-kit/tokens.css';
   import '@stark/autobus-one-kit/themes/classic.css';

   import { Button } from '@stark/autobus-one-kit/button';
   import { saveIcon } from '@stark/autobus-one-kit/icons';

   <Button icon={saveIcon}>Сохранить</Button>
   ```

Всё это на каждом изменении проверяет CI командой `pnpm test:consumer`.

## Что есть

| Импорт | Что это |
|---|---|
| `/button` | Кнопка и ссылка с видом кнопки, иконка |
| `/button-group` | Выбор одной или нескольких кнопок |
| `/input`, `/text-area` | Текст в одну и в несколько строк |
| `/password-input` | Пароль с кнопкой «показать» |
| `/masked-input` | Текст по маске: `00-000/A` |
| `/numeric-input` | Число с тысячами, границами и шагом, функция `formatNumber` |
| `/phone-input` | Телефон с выбором страны |
| `/drop-down-list` | Выбор одного пункта из короткого списка |
| `/combo-box` | Выбор одного пункта с поиском, в том числе на сервере |
| `/multi-select` | Выбор нескольких пунктов, строкой или плашками, пункт «Все» |
| `/drop-down-tree` | Выбор одного или нескольких узлов дерева в выпадающем списке с поиском |
| `/auto-complete` | Свободный текст с подсказками |
| `/date-picker` | День, месяц или год, функция `formatDate` |
| `/time-picker`, `/date-time-picker` | Время и дата со временем, функции `formatTime` и `formatDateTime` |
| `/duration-input` | Длительность в часах и минутах: `25:30`, функция `formatDuration` |
| `/period` | Начало и конец: дни, месяцы, годы, дата со временем или время |
| `/calendar`, `/multi-calendar` | Календарь на странице: один день или несколько |
| `/timeline` | Лента занятости: строки, время вправо, день, неделя и месяц, функция `getTimelineRange` |
| `/scheduler` | Календарь с событиями: день, недели, месяц и повестка, перенос и растягивание мышью, функция `getSchedulerRange` |
| `/checkbox`, `/radio-group` | Флажок и выбор одного варианта |
| `/field` | Строка формы: подпись, контрол, ошибка, режим просмотра |
| `/tabs` | Вкладки. Неактивная удаляется, с `keepMounted` прячется |
| `/expansion-panel` | Блок с шапкой, который сворачивается |
| `/main-menu` | Полоса меню наверху страницы, пункты из `/menu` |
| `/tooltip` | Подсказка у элемента |
| `/drop-down-button`, `/context-menu`, `/menu` | Меню у кнопки и по правой кнопке мыши, пункты к ним и к главному меню |
| `/window` | Окно: двигается, меняет размер, разворачивается |
| `/dialog` | Сообщения `showAlert`, `showConfirm`, `showChoice` |
| `/toast` | Уведомления `showToast` |
| `/kit-provider` | Язык, тексты, знаки в числах и тег подписей на всё приложение. Место для сообщений и уведомлений |
| `/phone` | `parsePhone` и `formatPhone` |
| `/icon`, `/icons` | Иконка и набор контуров |

Как ведёт себя каждый контрол, записано в [реестрах](docs/behavior).

## Форма

Значение хранит страница, ошибки тоже. `Field` связывает подпись с контролом, подсвечивает его и сообщает, что значение исправили:

```tsx
<Field.Root required error={errors.price} onErrorClear={() => clearError('price')}>
    <Field.Label>Цена</Field.Label>
    <Field.Control><NumericInput decimals={2} value={price} onValueChange={setPrice}/></Field.Control>
    <Field.Error/>
</Field.Root>
```

Подпись занимает 3 колонки из 12. Для всей формы ширину меняет переменная, для одной строки проп `labelColumns`:

```css
.form {
    --autobus-field-label-width: calc(100% * 4 / 12);
}
```

Если страница открывается для чтения, рядом с контролом ставится значение, а режим переключает `Field.Mode`:

```tsx
<Field.Mode editing={isEditing}>
    <Field.Root>
        <Field.Label>Цена</Field.Label>
        <Field.Value>{price === null ? 'Нет' : formatNumber(price, { decimals: 2 })}</Field.Value>
        <Field.Control><NumericInput decimals={2} value={price} onValueChange={setPrice}/></Field.Control>
    </Field.Root>
</Field.Mode>
```

Вся форма целиком есть в [Storybook](https://starkelessar.github.io/autobus-one-kit/), раздел «Форма».

## Списки

Пункты вида `{ id, text }` подходят как есть, для других есть `getId` и `getText`. Значение это ключ, вместе с ним приходит сам пункт:

```tsx
<ComboBox items={clients} value={clientId} onValueChange={(id, client) => setClientId(id)}/>
<MultiSelect items={clients} withAll value={clientIds} onValueChange={setClientIds}/>
```

Выбрано «Все»: значение `[-1]`.

Если пунктов много, их ищет сервер. Страница загружает пункты по тексту из `onSearchChange`, название уже выбранного передаёт в `selectedItem`:

```tsx
<ComboBox
    items={found}
    loading={isLoading}
    onSearchChange={setQuery}
    selectedItem={order.client}
    value={clientId}
    onValueChange={setClientId}
/>
```

## Даты и время

Значение это местный `Date` или `null`, у длительности число минут. Страница получает его при выборе, по Enter и при уходе с поля, а не на каждой цифре:

```tsx
<DatePicker value={date} onValueChange={setDate}/>
<DatePicker unit='month' value={month} onValueChange={setMonth}/>
<DateTimePicker value={departure} onValueChange={setDeparture}/>
<Period maxYears={1} value={period} onValueChange={setPeriod}/>
<MultiCalendar value={days} onValueChange={setDays}/>
```

- У `Period` значение `{ from, to }`. Начало позже конца: второе поле подтягивается, страница получает оба сразу.
- Неверный текст остаётся в поле с ошибкой, значение при этом `null`. Отличить его от пустого поля помогает `form.checkValidity()`. «Сбросить» в фильтре меняет у поля `key`: второй `null` текст не уберёт.
- Красные дни во всех календарях приложение задаёт один раз: `<KitProvider isNonWorkingDay={isHoliday}>`.

## Окна, сообщения, уведомления

Окно рисует страница, пока оно нужно. Крестик и Esc зовут `onClose`:

```tsx
{isOpen && (
    <Window.Root title='Заявка' modal onClose={() => setIsOpen(false)}>
        <Window.Content>…</Window.Content>
        <Window.Actions><Button onClick={save}>Сохранить</Button></Window.Actions>
    </Window.Root>
)}
```

Сообщения и уведомления это функции, их зовут откуда угодно. Рисует их `KitProvider`, он должен быть на странице:

```ts
if (await showConfirm({ title: 'Удалить заявку?', confirmText: 'Удалить', focusCancel: true })) {
    await remove(id);
    showToast({ kind: 'success', content: 'Заявка удалена' });
}
```

Сообщения показываются по очереди, одинаковые сливаются в одно.

Над чем стоят окна, решает переменная `--autobus-window-layer`: она должна быть больше `z-index` шапки сайта.

Страница целиком есть в [Storybook](https://starkelessar.github.io/autobus-one-kit/), раздел «Страница».

## Настройки на всё приложение

В ките есть два языка, `ru` и `en`. Без `KitProvider` он говорит по-русски и пишет числа как `1 234,50`. Другое задают один раз:

```tsx
<KitProvider
    locale='en'
    messages={messages}
    numberFormat={{ group: ',', decimal: '.' }}
    labelTag='label'
>
    <App/>
</KitProvider>
```

- `messages` это другие языки и замены встроенных текстов: `{ noData: { tr: 'Veri yok' } }`. Объект держат вне рендера.
- Словарей может быть несколько: `messages={[common, site]}`, последний важнее. Если словарь меняет русский текст, прежние переводы этого ключа сбрасываются. Чего нет на нужном языке, показывается по-русски.
- `labelTag` это тег подписей: `span` (по умолчанию), `div` или `label`.
- `formatNumber` этих настроек не видит, знаки ей передают вторым аргументом: `formatNumber(price, { numberFormat })`.

## Телефонные номера

Наружу поле отдаёт номер с плюсом и одними цифрами: `+79123456789`. Правила номеров весят больше самого кита, поэтому приходят отдельным файлом. Перед сохранением номер проверяют функцией из `/phone`, её тоже загружают через `import()`: сохранение верно, даже если нажали раньше, чем файл пришёл.

```ts
const { parsePhone } = await import('@stark/autobus-one-kit/phone');
const parsed = phone ? parsePhone(phone) : undefined;

if (parsed === null) {
    errors.phone = 'Некорректно введён номер телефона';
}

// на сервер уходит parsed?.number ?? ''
```

```ts
parsePhone('8 (912) 345-67-89'); // { number: '+79123456789', country: 'ru' }
parsePhone('912'); // null: длина не подходит стране
formatPhone('79123456789'); // '+7 912 345-67-89'
```

Номер без плюса относится к России, другую страну передают вторым аргументом: `parsePhone(phone, 'ae')`.

## Разработка

Нужны Node 24 и pnpm 11.

| Команда | Что делает |
|---|---|
| `pnpm lint` | ESLint и Stylelint |
| `pnpm typecheck` | Проверка типов |
| `pnpm test` | Тесты |
| `pnpm check` | Всё перечисленное сразу |
| `pnpm test:visual` | Сравнить вид всех историй с эталонными снимками |
| `pnpm test:visual:update` | Переснять эталоны. В git хранятся только снимки Linux: их делает workflow «Эталонные снимки», архив нужно просмотреть и закоммитить |
| `pnpm test:consumer` | Поставить кит через npm в пробный проект, собрать и открыть страницу. Нужна сеть |
| `pnpm stand` | Стенд сверки: слева открытая тема Kendo со значениями проекта, справа кит |
| `pnpm stand:check` | Сравнить стили обеих сторон во всех состояниях, пары снимков лежат в `stand/shots` |
| `pnpm storybook` | Каталог компонентов на порту 6006 |
| `pnpm icons:import save trash` | Добавить иконки в `src/icons` |
| `pnpm flags:import` | Перенести флаги стран для `PhoneInput` после обновления `intl-tel-input` |

Значения темы `classic` и контуры иконок взяты из открытых пакетов под Apache 2.0, флаги стран из пакета под MIT, подробности в [NOTICE](NOTICE).
