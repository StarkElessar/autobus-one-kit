# autobus-one-kit, этап 4 «Списки»: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** фильтр и форма страницы собираются на `ComboBox`, `MultiSelect`, `AutoComplete` и `DropDownList`.

**Architecture:** фокус всегда в поле, отмеченный пункт живёт в хуке `useList`, рисует его `ListBox` внутри `Popup`. Пункты страницы приводятся к общей записи `ListEntry`, поэтому список не знает ни про `getId`, ни про «Все». Поля это `InputBase` и свои правила выбора.

**Tech Stack:** как в этапе 3, новых зависимостей нет. Виртуализация `@tanstack/react-virtual` уже стоит.

**Spec:** [2026-12-19-stage-4-lists-design.md](../specs/2026-12-19-stage-4-lists-design.md).

## Global Constraints

Действуют ограничения планов этапов [0](2026-12-13-autobus-one-kit-stage-0.md), [1](2026-12-13-stage-1-simple-controls.md), [2](2026-12-19-stage-2-overlays.md) и [3](2026-12-19-stage-3-navigation.md), в том числе порядок каждой задачи. Добавляется:

- Правила `PH-*` проходят прежними тестами после перехода `PhoneInput` на общий список.
- В DOM нет ни списка, ни пунктов, пока поле закрыто.

## Review Focus

1. Ответ сервера пришёл позже новой буквы или после закрытия: Enter не выбирает чужой пункт (задача 4).
2. Новый массив `items` с теми же пунктами на каждой перерисовке страницы: прокрутка и отметка на месте (задача 1).
3. Группы и строки разной высоты: выбранный пункт виден сразу после открытия и не спрятан под заголовком (задача 1).
4. Tab, уход мышью, перекрытие окном, смена вкладки: значение меняется не больше одного раза (задача 3).
5. Значение сменила страница, пока человек печатает (задачи 3 и 5).

---

### Task 1: внутренний список, `PhoneInput` на нём

**Files:** Create `src/internal/{list.ts,list-box.tsx,list-box.module.scss,use-list.ts,use-close-when-disabled.ts}` и тесты; Modify `country-list.tsx`, `phone-input.tsx`, словарь.

**Produces:**

```ts
type ListId = string | number
interface ListEntry<T> { id: ListId; text: string; item: T | null; group?: string; disabled: boolean }
simplifyText(text: string): string            // без регистра и диакритики
findEntries(entries, query): entries          // по вхождению, порядок прежний
useList({ entries, startFromFirst? }): List   // active, isMoved, reset(id), point(id), handleKey(event, { edges })
ListBox({ list, selected, multiple, onSelect, renderItem, renderGroup, empty, label })
```

- [ ] Тесты логики и списка, код, `PhoneInput`, коммит.

### Task 2: `DropDownList`

**Produces:** `ItemSource<T, Id>` (`items`, `getId`, `getText`, `groupBy`, `isItemDisabled`, `renderItem`, `renderGroup`, `loading`), хук `useEntries`. `DropDownListProps<T, Id>`: `ItemSource`, `value`, `defaultValue`, `onValueChange(id, item)`, `selectedItem`, `onOpenChange`, `placeholder`.

- [ ] `docs/behavior/{lists,drop-down-list}.md`, тесты, код, история, стенд, коммит.

### Task 3: `ComboBox`, поиск у себя

- [ ] `docs/behavior/combo-box.md`: CB-1…CB-3, CB-5, CB-8, набор, Enter, Tab, уход, Esc. Тесты, код, истории (обычный, группы, цвет, каскад, с кнопкой), стенд, коммит.

### Task 4: `ComboBox`, поиск на сервере

**Produces:** `useServerSearch({ onSearchChange, minSearchLength }): { isPending, search(text), reset() }`.

- [ ] CB-4, CB-7, CB-9, подсказка о числе букв, гонки ответов. Тесты, код, история, коммит.

### Task 5: `MultiSelect`, одна строка

- [ ] `docs/behavior/multi-select.md`: MS-1…MS-4, MS-6, MS-8. `value` с «Все» это `[-1]`. Тесты, код, истории, стенд, коммит.

### Task 6: `MultiSelect`, плашки и поиск на сервере

- [ ] MS-5, MS-7, `display='chips'`, Backspace. Тесты, код, истории, коммит.

### Task 7: `AutoComplete`

- [ ] `docs/behavior/auto-complete.md`: AC-1, AC-2. Тесты, код, история, коммит.

### Task 8: страница целиком

- [ ] История «Страница» с фильтром, пробный потребитель, README, 100 000 пунктов в тесте, `pnpm check`, снимки, стенд. Ревью Astra, правки.
