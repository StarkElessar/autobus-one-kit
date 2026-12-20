import { useContext } from 'react';

import { CheckBase } from '#internal';
import { FieldContext } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';

import { RowContext } from '../table/row-context';

interface SelectCellProps {
	onToggle: () => void;
}

/** Флажок строки: состояние берёт из атрибутов своей строки. */
export function SelectCell({ onToggle }: SelectCellProps) {
	const translate = useTranslate();
	const { 'data-selected': selected = false, 'data-new': isNew } = useContext(RowContext);

	return (
		<FieldContext value={null}>
			<CheckBase
				type='checkbox'
				aria-label={translate('selectRow')}
				checked={selected === true}
				disabled={isNew}
				onChange={() => {
					onToggle();
				}}
			/>
		</FieldContext>
	);
}
