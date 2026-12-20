import { useMemo, useState } from 'react';

import type { GridColumn } from './column';
import type { GridFeature } from './feature';

const isSameList = <T>(first: readonly T[], second: readonly T[]) =>
	first.length === second.length && first.every((item, index) => item === second[index]);

/** Колонки после всех слоёв. Новый массив только тогда, когда что-то изменилось: иначе перерисовались бы все строки. */
export function useFeatureColumns<T>(given: ReadonlyArray<GridColumn<T>>, features: ReadonlyArray<GridFeature<T>>) {
	const current = features.map(({ columns }) => columns);
	const [known, setKnown] = useState(current);
	const transforms = isSameList(known, current) ? known : current;

	if (transforms !== known) {
		setKnown(transforms);
	}

	return useMemo(() => {
		const columns = transforms.reduce((result, transform) => transform?.(result) ?? result, given);

		// закреплённые всегда первые, порядок внутри каждой части прежний
		return columns.some(({ pinned }) => pinned)
			? [...columns.filter(({ pinned }) => pinned), ...columns.filter(({ pinned }) => !pinned)]
			: columns;
	}, [given, transforms]);
}
