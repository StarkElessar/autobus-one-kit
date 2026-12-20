import styles from './grid.module.scss';

import cn from 'classnames';
import type { CSSProperties, ReactNode } from 'react';

import type { GridColumn } from './column';
import { getPinProps } from './pin-props';

interface GridCellProps<T> {
	columns: ReadonlyArray<GridColumn<T>>;
	/** Номер колонки, с которой ячейка начинается. */
	index: number;
	/** Ячейка занимает несколько колонок. Закрепить её нельзя, только содержимое. */
	colSpan?: number | undefined;
	className?: string | undefined;
	/** Заливка. */
	color?: string | null | undefined;
	children?: ReactNode;
}

/** Ячейка в теле таблицы: линии, отступы, место закреплённой. */
export function GridCell<T>({
	columns,
	index,
	colSpan,
	className,
	color,
	children
}: GridCellProps<T>) {
	const pin = colSpan === undefined ? getPinProps(columns, index) : undefined;

	return (
		<td
			{...pin}
			data-filled={color ? true : undefined}
			style={color ? { ...pin?.style, '--grid-cell-fill': color } as CSSProperties : pin?.style}
			colSpan={colSpan}
			className={cn(styles.cell, className)}
		>
			{children}
		</td>
	);
}
