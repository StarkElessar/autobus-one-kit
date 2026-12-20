import type { GridColumn } from './column';
import { getStartVar } from './layout';

/** Место закреплённой ячейки. У последней из них граница заметнее. */
export const getPinProps = <T>(columns: ReadonlyArray<GridColumn<T>>, index: number, colSpan = 1) => {
	const last = columns[index + colSpan - 1];

	return columns[index]?.pinned
		? {
			'data-pinned': last?.pinEdge === false || columns[index + colSpan]?.pinned ? 'inner' : 'last',
			style: { insetInlineStart: `var(${getStartVar(index)})` }
		}
		: undefined;
};

/** Первая колонка грида или та, что стоит за закреплённой: линию слева от неё уже нарисовали. */
export const isPartStart = <T>(columns: ReadonlyArray<GridColumn<T>>, index: number) =>
	index === 0 || Boolean(columns[index - 1]?.pinned);
