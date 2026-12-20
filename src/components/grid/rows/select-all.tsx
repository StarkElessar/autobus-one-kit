import { CheckBase } from '#internal';
import { FieldContext } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';

import type { RowKey } from '../table/column';

interface SelectAllProps {
	keys: readonly RowKey[];
	selected: ReadonlySet<RowKey>;
	onChange: (keys: readonly RowKey[], isSelected: boolean) => void;
}

/** Флажок шапки: отмечает и снимает только загруженные строки. */
export function SelectAll({ keys, selected, onChange }: SelectAllProps) {
	const translate = useTranslate();
	const isChecked = keys.length > 0 && keys.every((key) => selected.has(key));

	return (
		<FieldContext value={null}>
			<CheckBase
				type='checkbox'
				aria-label={translate('selectAllRows')}
				checked={isChecked}
				disabled={!keys.length}
				onChange={({ target }) => {
					onChange(keys, target.checked);
				}}
			/>
		</FieldContext>
	);
}
