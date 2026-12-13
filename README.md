# @stark/autobus-one-kit

UI-кит на React 19: исходники без сборки, темы на CSS-переменных, лицензия MIT.

Пакет в начале пути, версии до `1.0` могут ломать совместимость. Устройство и порядок работ описаны в [дизайн-документе](docs/superpowers/specs/2026-12-12-autobus-one-kit-umbrella-design.md).

## Разработка

Нужны Node 24 и pnpm 11.

| Команда | Что делает |
|---|---|
| `pnpm lint` | ESLint и Stylelint |
| `pnpm typecheck` | Проверка типов |
| `pnpm test` | Тесты |
| `pnpm check` | Всё перечисленное сразу |
| `pnpm test:visual` | Сравнить вид всех историй с эталонными снимками |
| `pnpm test:visual:update` | Переснять эталоны. Снимки macOS и Windows в git не попадают, там только Linux |
| `pnpm stand` | Стенд сверки: слева открытая тема Kendo со значениями проекта, справа кит |
| `pnpm stand:check` | Сравнить стили обеих сторон во всех состояниях, пары снимков лежат в `stand/shots` |
| `pnpm storybook` | Каталог компонентов на порту 6006 |
| `pnpm icons:import save trash` | Добавить иконки в `src/icons` |

Значения темы `classic` и контуры иконок взяты из открытых пакетов под Apache 2.0, подробности в [NOTICE](NOTICE).
