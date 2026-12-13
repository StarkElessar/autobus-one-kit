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

Значения темы `classic` и контуры иконок взяты из открытых пакетов под Apache 2.0, подробности в [NOTICE](NOTICE).
