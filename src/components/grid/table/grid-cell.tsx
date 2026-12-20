import styles from './grid.module.scss';

import cn from 'classnames';
import type { ReactNode } from 'react';

import type { GridColumn } from './column';
import { getPinProps } from './pin-props';

interface GridCellProps<T> {
	columns: ReadonlyArray<GridColumn<T>>;
	/** Номер колонки, с которой ячейка начинается. */
	index: number;
	/** Ячейка занимает несколько колонок. Закрепить её нельзя, только содержимое. */
	colSpan?: number | undefined;
	className?: string | undefined;
	children?: ReactNode;
}

/** Ячейка в теле таблицы: линии, отступы, место закреплённой. */
export function GridCell<T>({
	columns,
	index,
	colSpan,
	className,
	children
}: GridCellProps<T>) {
	return (
		<td
			{...colSpan === undefined ? getPinProps(columns, index) : undefined}
			colSpan={colSpan}
			className={cn(styles.cell, className)}
		>
			{children}
		</td>
	);
}
