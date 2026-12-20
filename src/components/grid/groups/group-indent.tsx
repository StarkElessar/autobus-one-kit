import styles from './group-lines.module.scss';

import type { GridColumn } from '../table/column';
import { GridCell } from '../table/grid-cell';

interface GroupIndentProps<T> {
	columns: ReadonlyArray<GridColumn<T>>;
	/** Сколько групп вокруг строки. */
	count: number;
}

/** Отступы слева от заголовка и итога вложенной группы. */
export function GroupIndent<T>({ columns, count }: GroupIndentProps<T>) {
	return columns.slice(0, count).map(({ id }, index) => (
		<GridCell key={id} columns={columns} index={index} className={styles.indent}/>
	));
}
