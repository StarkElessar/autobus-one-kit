# autobus-one-kit, этап 3 «Вкладки, сворачиваемый блок и главное меню»: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** на ките собирается каркас страницы: меню сверху, вкладки и сворачиваемые блоки внутри.

**Architecture:** вкладки и блок делят внутреннюю панель, которая удаляет закрытое содержимое или прячет его через `<Activity>`. Вкладки и меню делят полосу, которая прокручивается стрелками. Выпадающая часть главного меню это `MenuList` этапа 2 с новым режимом: открытое мышью меню не берёт фокус.

**Tech Stack:** как в этапе 2. React не ниже 19.2 ради `<Activity>`, новых зависимостей нет.

**Spec:** [2026-12-19-stage-3-navigation-design.md](../specs/2026-12-19-stage-3-navigation-design.md).

## Global Constraints

Действуют ограничения планов этапов [0](2026-12-13-autobus-one-kit-stage-0.md), [1](2026-12-13-stage-1-simple-controls.md) и [2](2026-12-19-stage-2-overlays.md), в том числе порядок каждой задачи. Добавляется:

- Поведение `ContextMenu` и `DropDownButton` не меняется, их прежние тесты проходят без правок.
- Страница по вертикали не прокручивается из-за выбора вкладки или пункта.

## Review Focus

1. StrictMode дважды подключает эффекты: поле с `autoFocus` в панели не теряет фокус, открытый список не закрывается (задача 1).
2. Список или меню открыты в момент, когда страница сменила вкладку (задача 1).
3. Полоса ровно на границе: стрелки не мигают при ширине, в которую вкладки влезают без стрелок и не влезают с ними (задача 1).
4. Печатают в поле, мышь задела меню: текст, фокус и Enter остаются полю (задача 4).
5. Мышь, потом стрелки, потом снова мышь: подсвечен один пункт, Enter нажимает его (задача 4).

---

### Task 1: Tabs

**Files:** Create `src/internal/{panel.tsx,scroll-strip.tsx}`, `src/components/tabs/*`, `docs/behavior/tabs.md`; Modify `popup.tsx`, `menu-popup.tsx`, токены, темы, тест тем, `package.json` (React 19.2), иконка `chevron-left`.

**Produces:**

```ts
// panel.tsx: закрытое содержимое удалено или спрятано
Panel({ isActive, keepMounted, onFocusLost, ...div })
// scroll-strip.tsx: одна строка, которая листается стрелками
ScrollStrip({ className, children })
// tabs
Tabs = { Root, List, Tab, Panel }
```

- [ ] Правила TB-1 … TB-9 и тесты к ним: выбор мышью и стрелками, пропуск недоступных, вход с Tab без выбранной, `autoFocus`, `keepMounted`, фокус из закрытой панели, открытый список, прокрутка полосы, страница не двигается.
- [ ] Новая причина закрытия панели `PopupCloseReason.Hidden`: фокус никуда не переносит.
- [ ] Токен `--autobus-color-tab`.
- [ ] Стенд: обычная, выбранная, недоступная вкладка, панель.

### Task 2: ExpansionPanel

**Files:** Create `src/components/expansion-panel/*`, `docs/behavior/expansion-panel.md`; Modify токены.

**Produces:** `ExpansionPanel({ title, open, defaultOpen, onOpenChange, disabled, keepMounted, className, children })`.

- [ ] Правила EP-1 … EP-4: клик, Enter и пробел; управляет страница; недоступный; содержимое удалено или спрятано, фокус уходит на шапку.
- [ ] Токены `--autobus-color-section`, `--autobus-color-section-hover`, `--autobus-color-on-section`.
- [ ] Стенд: закрытый и открытый блок.

### Task 3: MainMenu, полоса и клавиатура

**Files:** Create `src/components/main-menu/*`, `docs/behavior/main-menu.md`; Modify `menu`, `menu-popup.tsx`, `menu-context.ts`.

**Produces:** `MainMenu({ end, className, children, 'aria-label' })`, у `Menu.Item` новый проп `current`.

- [ ] Правила MM-1 … MM-6: один шаг Tab, стрелки по кругу, открытие вниз и вверх, переход к соседнему меню, Esc по уровням, текущая страница.
- [ ] Стенд: полоса, обычный и текущий пункт.

### Task 4: MainMenu, мышь и касание

**Files:** Modify `main-menu`, `menu`, `menu-popup.tsx`.

- [ ] Правила MM-7 … MM-11: паузы 200 мс, соседнее меню сразу, фокус остаётся в поле, касание открывает и закрывает, список не выше 80% экрана.

### Task 5: Страница целиком

**Files:** Modify `src/stories/page.*`, `tests/consumer/*`, `README.md`, демо.

- [ ] Страница с меню, вкладками и блоком; прежние тесты страницы проходят.
- [ ] Потребитель собирает её, `pnpm test:consumer` проходит.
- [ ] Полная проверка: `pnpm check`, снимки, стенд, Astra по всему этапу.
