import styles from './rows.module.scss';

import { type MouseEvent, useCallback, useLayoutEffect, useMemo, useRef } from 'react';

import { useControllableState } from '#internal/use-controllable-value';

import { isGroupIndent } from '../groups/group';
import type { GridColumn, RowKey } from '../table/column';
import type { GridFeature } from '../table/feature';

import { SelectAll } from './select-all';
import { SelectCell } from './select-cell';
import { SelectionBar } from './selection-bar';

export interface GridSelectionOptions<T> {
	/** Тот же, что у `Grid`. Держите вне компонента или в `useCallback`. */
	getRowKey: (row: T) => RowKey;
	/** Вместе с `onSelectedKeysChange` выбором управляет страница. */
	selectedKeys?: readonly RowKey[] | undefined;
	onSelectedKeysChange?: ((keys: readonly RowKey[]) => void) | undefined;
	/** Можно отметить много строк, слева появляется колонка с флажками. @default false */
	multiple?: boolean | undefined;
	/** Отмеченное помнится между страницами. Только вместе с `multiple`. @default false */
	keep?: boolean | undefined;
}

const selectColumnId = '$select';
const noSelection: readonly RowKey[] = [];

/** В недоступной части страницы и на новой строке, которой у страницы ещё нет, выбирать нечего. */
const canSelect = ({ target, currentTarget }: MouseEvent<HTMLElement>) =>
	!currentTarget.closest('fieldset:disabled') && !(target as Element).closest('tr[data-new]');

/** Кликом выделили текст строки. Выделенное в другом месте не в счёт: на строке, которую можно нести, браузер его не сбрасывает. */
const hasTextSelected = ({ target }: MouseEvent<HTMLElement>) => {
	const selection = document.getSelection();
	const row = (target as Element).closest('tr[data-index]');

	return row !== null && selection?.isCollapsed === false && selection.containsNode(row, true);
};

/** Выбор строк: одна строка или много, с флажками в колонке и полосой над таблицей. */
export function useGridSelection<T>({
	getRowKey,
	selectedKeys: givenSelectedKeys,
	onSelectedKeysChange,
	multiple = false,
	keep = false
}: GridSelectionOptions<T>): GridFeature<T> {
	const [selectedKeys, setSelectedKeys] = useControllableState({
		value: givenSelectedKeys,
		defaultValue: noSelection,
		onValueChange: onSelectedKeysChange
	});
	const selected = useMemo(() => new Set(selectedKeys), [selectedKeys]);

	const toggle = useCallback(
		(row: T) => {
			const key = getRowKey(row);

			setSelectedKeys(selected.has(key)
				? selectedKeys.filter((item) => item !== key)
				: [...selectedKeys, key]);
		},
		[getRowKey, selected, selectedKeys, setSelectedKeys]
	);
	const toggleRef = useRef(toggle);

	const selectOne = (key: RowKey) => {
		if (selectedKeys.length === 1 && selectedKeys[0] === key) {
			return;
		}

		setSelectedKeys([key]);
	};

	const changeAll = (keys: readonly RowKey[], isSelected: boolean) => {
		const keySet = new Set(keys);

		setSelectedKeys(isSelected
			? [...selectedKeys, ...keys.filter((key) => !selected.has(key))]
			: selectedKeys.filter((key) => !keySet.has(key)));
	};

	useLayoutEffect(
		() => {
			toggleRef.current = toggle;
		},
		[toggle]
	);

	return {
		columns: useCallback(
			(given: ReadonlyArray<GridColumn<T>>) => {
				if (!multiple) {
					return given;
				}

				const first = given.findIndex((column) => !isGroupIndent(column));
				const index = first < 0 ? given.length : first;

				return [
					...given.slice(0, index),
					{
						id: selectColumnId,
						width: 40,
						stretch: false,
						resizable: false,
						sortable: false,
						menu: false,
						pinned: true,
						pinEdge: false,
						cell: (row: T) => (
							<SelectCell
								onToggle={() => {
									toggleRef.current(row);
								}}
							/>
						)
					},
					...given.slice(index)
				];
			},
			[multiple]
		),
		getRowAttributes: (row) => selected.has(getRowKey(row))
			? {
				'className': styles.selected,
				'data-selected': true,
				'aria-current': multiple ? undefined : true
			}
			: undefined,
		renderTitle: (column, title, rows) => column.id === selectColumnId
			? <SelectAll rows={rows} getRowKey={getRowKey} selected={selected} onChange={changeAll}/>
			: title,
		onRowClick: (row, _column, event) => {
			const hasSelectedText = hasTextSelected(event);
			const isSecondClick = event.detail === 2;

			if (!canSelect(event)) {
				return;
			}

			if (multiple) {
				if (isSecondClick || !hasSelectedText) {
					toggle(row);
				}

				return;
			}

			if (!hasSelectedText) {
				selectOne(getRowKey(row));
			}
		},
		onRowContextMenu: (row, _column, event) => {
			if (multiple || !canSelect(event)) {
				return;
			}

			selectOne(getRowKey(row));
		},
		renderTop: (_columns, rows, isLoading) => (
			<SelectionBar
				rows={rows}
				getRowKey={getRowKey}
				selectedKeys={selectedKeys}
				isLoading={isLoading}
				keep={multiple && keep}
				onChange={setSelectedKeys}
			/>
		)
	};
}
