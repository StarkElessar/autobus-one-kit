import styles from './group-lines.module.scss';

import type { GridColumn } from '../table/column';
import { GridCell } from '../table/grid-cell';

import type { GridTotals } from './grid-totals';
import { GroupIndent } from './group-indent';

interface GroupFooterProps<T> {
	columns: ReadonlyArray<GridColumn<T>>;
	level: number;
	totals: GridTotals;
}

/** Ячейки итогов группы. */
export function GroupFooter<T>({ columns, level, totals }: GroupFooterProps<T>) {
	return (
		<>
			<GroupIndent columns={columns} count={level}/>
			{columns.slice(level).map(({ id, total }, index) => (
				<GridCell key={id} columns={columns} index={level + index} className={styles.footer}>
					{total?.(totals[id] ?? 0)}
				</GridCell>
			))}
		</>
	);
}
