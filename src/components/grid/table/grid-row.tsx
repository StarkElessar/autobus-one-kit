import styles from './grid.module.scss';

import { memo, type Ref } from 'react';

import type { GridColumn } from './column';
import { getPinProps } from './pin-props';

interface GridRowProps<T> {
	ref: Ref<HTMLTableRowElement>;
	row: T;
	index: number;
	/** Сколько строк занимает шапка: они тоже считаются. */
	headRows: number;
	columns: ReadonlyArray<GridColumn<T>>;
}

function GridRowBase<T>({
	ref,
	row,
	index,
	headRows,
	columns
}: GridRowProps<T>) {
	return (
		<tr
			ref={ref}
			data-index={index}
			aria-rowindex={headRows + index + 1}
		>
			{columns.map((column, columnIndex) => (
				<td key={column.id} {...getPinProps(columns, columnIndex)} className={styles.cell}>{column.cell(row)}</td>
			))}
		</tr>
	);
}

/** `memo`: прокрутка и чужие изменения не должны заново рисовать ячейки. */
export const GridRow = memo(GridRowBase) as typeof GridRowBase;
