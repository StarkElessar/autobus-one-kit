import cn from 'classnames';
import { memo, type Ref } from 'react';

import type { GridColumn } from './column';
import type { GridFeature, RowAttributes } from './feature';
import { GridCell } from './grid-cell';
import { GridLine } from './grid-line';
import { RowContext } from './row-context';

const noAttributes: RowAttributes = {};

/** Атрибуты от всех слоёв вместе. */
export const getRowAttributes = <T,>(line: T | GridLine<T>, features: ReadonlyArray<GridFeature<T>>): RowAttributes => {
	if (line instanceof GridLine) {
		return noAttributes;
	}

	const parts = features.map((feature) => feature.getRowAttributes?.(line)).filter((part) => part !== undefined);

	return parts.length
		? { ...parts.reduce((all, part) => ({ ...all, ...part })), className: cn(parts.map(({ className }) => className)) || undefined }
		: noAttributes;
};

interface GridRowProps<T> {
	ref: Ref<HTMLTableRowElement>;
	line: T | GridLine<T>;
	index: number;
	/** Сколько строк занимает шапка: они тоже считаются. */
	headRows: number;
	columns: ReadonlyArray<GridColumn<T>>;
	attributes: RowAttributes;
}

function GridRowBase<T>({
	ref,
	line,
	index,
	headRows,
	columns,
	attributes
}: GridRowProps<T>) {
	return (
		<tr
			{...attributes}
			ref={ref}
			data-index={index}
			aria-rowindex={headRows + index + 1}
		>
			{line instanceof GridLine
				? line.render(columns)
				: (
					<RowContext value={attributes}>
						{columns.map((column, columnIndex) => (
							<GridCell
								key={column.id}
								columns={columns}
								index={columnIndex}
								className={column.cellClassName}
								color={column.cellColor?.(line)}
							>
								{column.cell(line)}
							</GridCell>
						))}
					</RowContext>
				)}
		</tr>
	);
}

const isSame = (first: object, second: object) => {
	const entries = Object.entries(first);

	return entries.length === Object.keys(second).length
		&& entries.every(([name, value]) => Object.is(value, (second as Record<string, unknown>)[name]));
};

/** `memo`: прокрутка и чужие изменения не должны заново рисовать ячейки. Атрибуты каждый раз новый объект, важны только значения. */
export const GridRow = memo(
	GridRowBase,
	({ attributes, ...previous }, { attributes: nextAttributes, ...next }) => isSame(previous, next) && isSame(attributes, nextAttributes)
) as typeof GridRowBase;
