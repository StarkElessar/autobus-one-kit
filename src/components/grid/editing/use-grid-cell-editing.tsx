import { useCallback, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';

import type { GridColumn, RowKey } from '../table/column';
import type { GridFeature } from '../table/feature';
import { GridLine, type GridLines } from '../table/grid-line';

import { CellEditStore, getChangedColumns, type RowChange } from './cell-edit-store';
import { EditableCell } from './editable-cell';

export interface GridCellEditingOptions<T> {
	/** Те же строки, что у `Grid`. */
	rows: readonly T[];
	/** Тот же, что у `Grid`. */
	getRowKey: (row: T) => RowKey;
	/**
	 * Сохраняет изменения. Завершите `Promise`, когда новые строки уже у грида. Ошибка оставит введённое на месте,
	 * её `message` виден при наведении на ячейку.
	 */
	onSave: (changes: ReadonlyArray<RowChange<T>>) => Promise<void>;
	/** Какие ячейки править нельзя, хотя у колонки есть `edit`. Держите вне компонента или в `useCallback`. */
	canEdit?: ((row: T, columnId: string) => boolean) | undefined;
	/**
	 * Изменения копятся, пока их не сохранит `flush`.
	 * @default false
	 */
	manual?: boolean | undefined;
}

export interface GridCellEditing<T> {
	/** Для `features`. С группами ставьте после них: тогда правка не перекладывает строку в другую группу на ходу. */
	feature: GridFeature<T>;
	/** Есть несохранённое. */
	isChanged: boolean;
	/**
	 * Новая строка встаёт первой и открывается на правку. Ключ у неё должен быть свой.
	 * Открыта ячейка с неверным значением: сначала его исправляют, строка не появится.
	 */
	add: (row: T) => void;
	/**
	 * Закрывает ячейку и сохраняет всё, что осталось.
	 * `false`: не вышло или в ячейке неверное значение, загружать строки заново рано.
	 */
	flush: () => Promise<boolean>;
}

const always = () => true;

/** Правка прямо в ячейках тех колонок, у которых есть `edit`. */
export function useGridCellEditing<T extends object>({
	rows,
	getRowKey,
	onSave,
	canEdit = always,
	manual = false
}: GridCellEditingOptions<T>): GridCellEditing<T> {
	const [store] = useState(() => new CellEditStore<T>({ rows, getRowKey, onSave, manual }));
	const { edits, active } = useSyncExternalStore(store.subscribe, store.getState);
	const [addedCount, setAddedCount] = useState(0);
	const hasNew = [...edits.values()].some(({ isNew }) => isNew);

	useLayoutEffect(
		() => {
			store.setOptions({ rows, getRowKey, onSave, manual });
		},
		[store, rows, getRowKey, onSave, manual]
	);

	// из новой строки ушли: нажали или перевели фокус мимо неё
	useEffect(
		() => {
			if (!hasNew) {
				return;
			}

			const handleLeave = ({ target }: Event) => {
				if (!(target as Element).closest('tr[data-new]')) {
					// поле отдаёт значение, когда теряет фокус, а это будет сразу после нажатия
					window.setTimeout(() => {
						store.leaveNewRows();
					});
				}
			};

			document.addEventListener('pointerdown', handleLeave, { capture: true });
			document.addEventListener('focusin', handleLeave, { capture: true });

			return () => {
				document.removeEventListener('pointerdown', handleLeave, { capture: true });
				document.removeEventListener('focusin', handleLeave, { capture: true });
			};
		},
		[store, hasNew]
	);

	return {
		isChanged: edits.size > 0,
		add: useCallback(
			(row: T) => {
				if (store.add(row)) {
					setAddedCount((count) => count + 1);
				}
			},
			[store]
		),
		flush: useCallback(() => store.flush(), [store]),
		feature: {
			columns: useCallback(
				(given: ReadonlyArray<GridColumn<T>>) => given.map((column) => column.edit
					? {
						...column,
						cell: (row: T) => <EditableCell row={row} column={column} store={store} canEdit={canEdit}/>
					}
					: column),
				[store, canEdit]
			),
			lines: useCallback(
				(lines: GridLines<T>) => {
					if (!edits.size) {
						return lines;
					}

					const added = [...edits]
						// сохранённая уже пришла со страницей, а ответ на запрос ещё нет
						.filter(([key, { isNew }]) => isNew && !rows.some((row) => getRowKey(row) === key))
						.map(([, edit]) => edit)
						.reverse();

					return [
						...added.map((edit) => store.merge(edit.row, edit)),
						...lines.map((line) => {
							const edit = line instanceof GridLine ? undefined : edits.get(getRowKey(line));

							return edit ? store.merge(line as T, edit) : line;
						})
					];
				},
				[store, edits, rows, getRowKey]
			),
			// новая строка стоит первой, а грид мог быть прокручен
			scrollKey: addedCount,
			keepRow: active?.key,
			getRowAttributes: (row) => {
				const key = getRowKey(row);
				const edit = edits.get(key);
				const opened = active?.key === key ? active.columnId : undefined;

				return edit || opened !== undefined
					? {
						'data-opened': opened,
						'data-changed': edit && getChangedColumns(edit).join('\n'),
						'data-error': edit?.error,
						'data-saving': edit?.isSaving || undefined,
						'data-new': edit?.isNew || undefined
					}
					: undefined;
			},
			onRowClick: (row, column, event) => {
				if (column.edit && canEdit(row, column.id) && !event.currentTarget.closest('fieldset:disabled')) {
					store.open(row, column.id);
				}
			}
		}
	};
}
