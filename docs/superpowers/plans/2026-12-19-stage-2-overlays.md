# autobus-one-kit, этап 2 «Окна, сообщения, подсказки и меню»: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** на ките можно собрать страницу с окнами, сообщениями, подсказками и меню, без списков, дат и грида.

**Architecture:** всё, что стоит поверх страницы, держится на двух внутренних частях: список открытых слоёв `layers.ts` (Esc, закрытие меню, верхнее модальное окно) и панель `Popup` (верхний слой, положение). Окно и сообщение это `<dialog>`. Сообщения и уведомления лежат в хранилищах вне React, рисует их `KitProvider`.

**Tech Stack:** как в этапе 1, новых зависимостей нет.

**Spec:** [2026-12-19-stage-2-overlays-design.md](../specs/2026-12-19-stage-2-overlays-design.md). Правила с номерами (WN, DG, TS, TP, ME, CX, DB) описаны там, здесь только ссылки на них.

## Global Constraints

Действуют ограничения планов этапов [0](2026-12-13-autobus-one-kit-stage-0.md) и [1](2026-12-13-stage-1-simple-controls.md). Добавляется:

- Новых рантайм-зависимостей нет.
- `document.addEventListener('keydown')` ради Esc есть только в `layers.ts`.
- Положение панелей считает только `use-popover.ts`, `@floating-ui/dom` больше никто не импортирует.
- Анимаций нет. Переход цвета у кнопок остаётся.
- **Порядок каждой задачи:** правила в `docs/behavior/` → падающие тесты → код → проверка поломками → `pnpm check` → снимки просмотрены → локальный коммит → Astra → правки отдельным коммитом. Пуш по слову владельца.

## Review Focus

1. Esc, когда открыто сразу несколько: список стран в окне, меню поверх модального окна, сообщение над окном (задачи 1, 6, 8).
2. Сообщение из обработчика закрытия окна: `onClose` ждёт `showConfirm`, окно в это время открыто, фокус возвращается в него (задача 8).
3. React StrictMode дважды подключает эффекты: окно не закрывается, вопрос не завершается сам, фокус возвращается куда надо (задачи 1, 6, 8).
4. События React поднимаются по дереву компонентов сквозь порталы: `submit` и `contextmenu` из окна не доходят до страницы, которая его открыла (задачи 4, 6). `keydown` доходит, как у любого портала: остановить его значит отключить горячие клавиши страницы.
5. Окно браузера стало меньше, пока окно сдвинуто или развёрнуто (задача 7).

## Карта файлов

| Путь | За что отвечает |
|---|---|
| `src/internal/layers.ts` | Список открытых слоёв, Esc, верхнее модальное окно |
| `src/internal/use-popover.ts` | Показ в верхнем слое и положение у элемента или точки |
| `src/internal/popup.tsx` | Панель, которая закрывается по Esc, Tab и клику мимо |
| `src/internal/modal.tsx` | Общее у окна и сообщения: `<dialog>`, фокус, слой |
| `src/internal/menu-popup.tsx` | Меню в панели: фокус, клавиатура, вложенность |
| `src/internal/queue.ts` | Хранилище сообщений и уведомлений вне React |
| `src/components/{tooltip,menu,context-menu,drop-down-button,window,dialog,toast}/` | Компонент, стили, истории, тесты |

Файлы заводятся, когда они понадобились. Если хватает меньшего числа, лишние не нужны.

---

### Task 1: Слои и панель

**Files:** Create `src/internal/{layers.ts,use-popover.ts}`; Modify `src/internal/popup.tsx`, `src/components/phone-input/phone-input.tsx`. Test: `src/internal/{layers,popup}.browser.test.tsx`.

**Produces:**

```ts
// layers.ts
export interface Layer {
	/** Окно берёт Esc, только если в нём стоит фокус, панель всегда. */
	takesEscape: () => boolean;
	onEscape: () => void;
	/** Панели закрываются, когда над ними открылось окно (WN-15). У окон этого нет. */
	onCovered?: () => void;
	/** Есть у модальных окон. */
	modal?: HTMLDialogElement;
}
export function openLayer(layer: Layer): () => void;
export function subscribeLayers(listener: () => void): () => void;
export function getTopModal(): HTMLDialogElement | null;

// use-popover.ts
export type PopoverAnchor = RefObject<HTMLElement | null> | { x: number; y: number };
export function usePopover(popupRef, anchor: PopoverAnchor, options: { placement?: Placement; fitFrame?: boolean; arrowRef?: RefObject<HTMLElement | null> }): { isShown: boolean };
```

- [ ] Тесты: из двух панелей Esc закрывает верхнюю; окно без фокуса Esc не берёт; `isComposing` не считается; открытое окно закрывает панели; панель у точки не выходит за экран; прежние тесты `PhoneInput` проходят без изменений.
- [ ] `Popup` получает `anchor`, `placement`, остальное через `openLayer` и `usePopover`. Высота панели не больше места на экране.

### Task 2: Tooltip

**Files:** Create `src/components/tooltip/*`, `docs/behavior/tooltip.md`; Modify токены, темы, тест тем, `src/icons` (`infoIcon`). **Правила:** TP-1 … TP-6.

**Produces:** `<Tooltip content placement>{элемент}</Tooltip>`, `TooltipPlacement`.

- [ ] До кода проверить в Chromium, какие события мыши доходят от недоступной кнопки, и записать решение в журнал.
- [ ] `aria-describedby` дописывается к уже заданному и снимается при скрытии.
- [ ] Новые токены: `--autobus-color-tooltip`, `--autobus-color-on-tooltip`.

### Task 3: Menu и DropDownButton

**Files:** Create `src/internal/menu-popup.tsx`, `src/components/{menu,drop-down-button}/*`, `docs/behavior/{menu,drop-down-button}.md`. **Правила:** ME-1, ME-2, ME-3, ME-5 … ME-8, DB-1 … DB-3.

**Produces:** `Menu = { Item, Separator }`; внутренний `MenuPopup({ anchor, placement, focusFirst, onClose, children })`.

- [ ] Пункт под мышью получает фокус, подсветка одна для мыши и клавиатуры.
- [ ] С меню, открытым клавишей, фокус на первом пункте; с открытым мышью фокус на самом меню, а первая стрелка ведёт на первый пункт.
- [ ] Стенд: пункт меню в обычном состоянии, под мышью, недоступный.

### Task 4: ContextMenu

**Files:** Create `src/components/context-menu/*`, `docs/behavior/context-menu.md`. **Правила:** CX-1, CX-2.

**Produces:** `<ContextMenu items onOpen>{область}</ContextMenu>`, `items: ReactNode | (() => ReactNode)`.

- [ ] `contextmenu` из окна, открытого внутри области, меню не открывает.
- [ ] Правая кнопка по самому меню не открывает меню браузера.

### Task 5: Вложенные меню

**Files:** Modify `menu-popup.tsx`, `menu`. **Правила:** ME-4, вложенная часть ME-1 и ME-5.

**Produces:** `Menu.Sub({ label, icon, disabled, children })`.

- [ ] Открывается у правого края, если места нет, слева. Закрывается с задержкой, чтобы мышь успела дойти по диагонали.

### Task 6: Window

**Files:** Create `src/internal/modal.tsx`, `src/components/window/*`, `docs/behavior/window.md`. **Правила:** WN-1 … WN-4, WN-8 … WN-15.

**Produces:** `Window = { Root, Content, Actions }`, `WindowCloseReason`.

- [ ] Обычное окно `dialog.show()` в `body`, модальное `showModal()`. Поверх модального любое становится модальным.
- [ ] Встроенное закрытие `<dialog>` по Esc и форме с `method='dialog'` не срабатывает: решает страница.
- [ ] Токены: `--autobus-window-layer`, `--autobus-color-backdrop`. Стенд: рамка, шапка, заголовок, крестик, содержимое.

### Task 7: Движение и размер окна

**Files:** Create `src/components/window/window-geometry.ts` с тестом в Node; Modify `window`. **Правила:** WN-5, WN-6, WN-7.

**Produces:** чистые функции `moveWindow`, `resizeWindow`, `keepReachable` над `{ x, y, width, height }` и размером экрана.

- [ ] Мышь и палец через `setPointerCapture`. Во время движения `<iframe>` внутри мышь не получает.

### Task 8: Сообщения

**Files:** Create `src/internal/queue.ts`, `src/components/dialog/*`, `docs/behavior/dialog.md`, `src/icons`; Modify `KitProvider`, словарь. **Правила:** DG-1 … DG-9.

**Produces:** `showAlert`, `showConfirm`, `showChoice`, `DialogIcon`, их типы настроек.

- [ ] Несколько `KitProvider` рисуют сообщение один раз. Сообщение до первого `KitProvider` завершается ошибкой, в StrictMode ничего не завершается само.
- [ ] Тексты на языке `KitProvider`.

### Task 9: Уведомления

**Files:** Create `src/components/toast/*`, `docs/behavior/toast.md`; Modify `KitProvider`. **Правила:** TS-1 … TS-7.

**Produces:** `showToast({ kind, content, duration }): () => void`, `ToastKind`.

- [ ] Время живёт в хранилище: когда открылось или закрылось модальное окно, уведомление переезжает, а отсчёт не начинается заново.

### Task 10: Страница целиком

**Files:** Create `src/stories/page.stories.tsx`; Modify `tests/consumer/*`, `README.md`.

- [ ] История из раздела 7 спека с проверкой фокуса и Esc на каждом шаге.
- [ ] Потребитель: типы в TypeScript 6.0 и 5.9, dev-режим, страница без сообщений не тащит лишнего.
- [ ] Отчёт владельцу: что решено по ходу, что не проверено.
