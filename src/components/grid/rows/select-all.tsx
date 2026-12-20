import { useMemo } from 'react';

import { CheckBase } from '#internal';
import { FieldContext } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';

import type { RowKey } from '../table/column';

interface SelectAllProps<T> {
	rows: readonly T[];
	getRowKey: (row: T) => RowKey;
	selected: ReadonlySet<RowKey>;
	onChange: (keys: readonly RowKey[], isSelected: boolean) => void;
}

/** Флажок шапки: отмечает и снимает только загруженные строки. */
export function SelectAll<T>({
	rows,
	getRowKey,
	selected,
	onChange
}: SelectAllProps<T>) {
	const translate = useTranslate();
	// шапка рисуется на каждом шаге прокрутки, а строк бывает много
	const isChecked = useMemo(
		() => rows.length > 0 && rows.every((row) => selected.has(getRowKey(row))),
		[rows, getRowKey, selected]
	);

	return (
		<FieldContext value={null}>
			<CheckBase
				type='checkbox'
				aria-label={translate('selectAllRows')}
				checked={isChecked}
				disabled={!rows.length}
				onChange={({ target }) => {
					onChange(rows.map(getRowKey), target.checked);
				}}
			/>
		</FieldContext>
	);
}
