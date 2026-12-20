import { memo, type Ref } from 'react';

import type { GridColumn } from './column';
import { GridCell } from './grid-cell';
import { GridLine } from './grid-line';

interface GridRowProps<T> {
	ref: Ref<HTMLTableRowElement>;
	line: T | GridLine<T>;
	index: number;
	/** Сколько строк занимает шапка: они тоже считаются. */
	headRows: number;
	columns: ReadonlyArray<GridColumn<T>>;
}

function GridRowBase<T>({
	ref,
	line,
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
			{line instanceof GridLine
				? line.render(columns)
				: columns.map((column, columnIndex) => (
					<GridCell key={column.id} columns={columns} index={columnIndex} className={column.cellClassName}>
						{column.cell(line)}
					</GridCell>
				))}
		</tr>
	);
}

/** `memo`: прокрутка и чужие изменения не должны заново рисовать ячейки. */
export const GridRow = memo(GridRowBase) as typeof GridRowBase;
