import styles from './editing.module.scss';

import cn from 'classnames';
import { type KeyboardEvent, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

import { FieldContext } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import { openLayer } from '#internal/layers';

import { showInCell } from '../table/body-view';
import type { GridColumn } from '../table/column';
import { GridLine } from '../table/grid-line';
import { RowContext } from '../table/row-context';
import { type TableContent, TableContext } from '../table/table-context';

import type { CellEditStore } from './cell-edit-store';

interface EditableCellProps<T extends object> {
	row: T;
	column: GridColumn<T>;
	store: CellEditStore<T>;
	canEdit: (row: T, columnId: string) => boolean;
}

const focusable = 'input, textarea, select, button, [tabindex], [contenteditable]';
/** Контрол, который сам считает своё значение неверным. */
const wrongControl = 'input:invalid, textarea:invalid, select:invalid';

/** Ячейка, которую можно править. Одна и та же обёртка остаётся и в просмотре, и в правке: через неё проходит фокус. */
export function EditableCell<T extends object>({
	row,
	column,
	store,
	canEdit
}: EditableCellProps<T>) {
	const translate = useTranslate();
	const attributes = useContext(RowContext);
	const tableRef = useContext(TableContext);
	const ref = useRef<HTMLDivElement>(null);
	const isAllowed = canEdit(row, column.id);
	const isOpened = attributes['data-opened'] === column.id;
	const isChanged = String(attributes['data-changed'] ?? '').split('\n').includes(column.id);
	const error = isChanged ? attributes['data-error'] : undefined;
	const { active } = store.getState();

	const open = () => {
		// ячейка не контрол, браузер её сам не отключает
		if (ref.current?.closest('fieldset:disabled') === null) {
			store.open(row, column.id);
		}
	};

	/** Соседняя доступная ячейка: в строке, потом в соседних строках, в том числе ещё не отрисованных. */
	const findNext = (step: 1 | -1) => {
		const { lines, columns } = tableRef.current as TableContent<T>;
		const editable = columns.filter(({ edit }) => edit);
		const getPlace = (index: number) => ({
			line: lines[Math.floor(index / editable.length)],
			columnId: editable[index % editable.length]?.id
		});
		const start = lines.indexOf(row) * editable.length + editable.findIndex(({ id }) => id === column.id);

		for (let index = start + step; index >= 0 && index < lines.length * editable.length; index += step) {
			const { line, columnId } = getPlace(index);

			if (line !== undefined && !(line instanceof GridLine) && columnId !== undefined && canEdit(line, columnId)) {
				return { row: line, columnId };
			}
		}

		return null;
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
		const target = event.target as HTMLElement;

		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
			return;
		}

		if (!isOpened) {
			if (isAllowed && target === ref.current && (event.key === 'Enter' || event.key === 'F2')) {
				event.preventDefault();
				open();
			}

			return;
		}

		const isInPopup = target.closest('[popover]') !== null;
		/** У кнопки и многострочного поля Enter свой. */
		const hasOwnEnter = target.closest('button, textarea, [contenteditable]') !== null;

		if (event.key === 'Enter' && !isInPopup && !hasOwnEnter) {
			event.preventDefault();

			if (store.leave()) {
				ref.current?.focus({ preventScroll: true });
			}
		}
		else if (event.key === 'Tab') {
			const next = findNext(event.shiftKey ? -1 : 1);

			// дальше править нечего: фокус уходит из таблицы сам
			if (next) {
				event.preventDefault();
				store.open(next.row, next.columnId);
			}
		}
	};

	useLayoutEffect(
		() => {
			const cell = ref.current;

			if (!cell || !isAllowed) {
				return;
			}

			return store.register(cell, row, column.id);
		},
		[store, row, column.id, isAllowed]
	);

	useLayoutEffect(
		() => {
			const cell = ref.current;
			const control = isOpened ? cell?.querySelector<HTMLElement>(focusable) : null;

			if (!cell || !isOpened) {
				return;
			}

			control?.focus();
			showInCell(cell);

			if (control instanceof HTMLInputElement) {
				control.select();
			}

			const opened = store.getState().active;
			const removeCommit = store.setCommit(() => {
				// часть контролов отдаёт значение, только когда теряет фокус, а ошибку показывает после перерисовки
				if (cell.contains(document.activeElement) && document.activeElement !== cell) {
					flushSync(() => {
						cell.focus({ preventScroll: true });
					});
				}

				const wrong = cell.querySelector<HTMLElement>(wrongControl);

				wrong?.focus();

				return !wrong;
			});

			// Esc отменяет правку, а окно, в котором лежит грид, остаётся. Список в самой ячейке открывается поверх и закроется раньше
			const closeLayer = openLayer({
				takesEscape: () => cell.contains(document.activeElement),
				onEscape: () => {
					store.cancel();
					cell.focus({ preventScroll: true });
				},
				// ячейка никого не закрывает и сама под окном остаётся открытой
				onCovered: () => undefined
			});

			return () => {
				closeLayer();

				// строки не стало или грид убрали. В строгом режиме эффект повторяется, а ячейка остаётся на месте
				queueMicrotask(() => {
					if (!cell.isConnected && store.getState().active === opened) {
						store.close();
					}

					removeCommit();
				});
			};
		},
		[store, isOpened]
	);

	// строку запретили править, пока ячейка была открыта
	useEffect(
		() => {
			if (isOpened && !isAllowed) {
				// закрытие перерисовывает контрол сразу, а в эффекте так нельзя
				queueMicrotask(() => {
					store.close();
				});
			}
		},
		[store, isOpened, isAllowed]
	);

	return (
		<div
			ref={ref}
			data-edit-cell={isAllowed || undefined}
			tabIndex={-1}
			title={error === undefined ? undefined : String(error) || translate('notSaved')}
			className={cn(styles.cell, isOpened && styles.opened, isChanged && styles.changed, error !== undefined && styles.failed)}
			onKeyDown={handleKeyDown}
			onMouseDown={(event) => {
				// нажали на отступ вокруг контрола: фокус остаётся в контроле
				if (isOpened && event.target === event.currentTarget) {
					event.preventDefault();
				}
			}}
			onBlur={({ relatedTarget }) => {
				const cell = ref.current;

				if (!isOpened || cell?.contains(relatedTarget)) {
					return;
				}

				queueMicrotask(() => {
					const isInside = cell?.contains(document.activeElement);
					/** Открыта панель, или неверное значение ждёт, пока его исправят. */
					const isHeld = cell?.querySelector(`:popover-open, ${wrongControl}`) !== null;

					// окно браузера сменили: вернутся, и фокус будет на месте
					if (document.hasFocus() && !isInside && !isHeld && store.getState().active === active) {
						store.leave();
					}
				});
			}}
		>
			{isOpened && active && column.edit
				? (
					<FieldContext value={null}>
						{column.edit({
							row,
							invalid: error !== undefined,
							change: (patch) => {
								store.change(active, patch);
							}
						})}
					</FieldContext>
				)
				: column.cell(row)}
		</div>
	);
}
