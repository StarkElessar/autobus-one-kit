import { useMemo } from 'react';

import { useSameList } from '#internal/use-same-list';

import type { GridColumn } from './column';
import type { GridFeature } from './feature';

/** Колонки после всех слоёв. Новый массив только тогда, когда что-то изменилось: иначе перерисовались бы все строки. */
export function useFeatureColumns<T>(given: ReadonlyArray<GridColumn<T>>, features: ReadonlyArray<GridFeature<T>>) {
	const transforms = useSameList(features.map(({ columns }) => columns));

	return useMemo(
		() => {
			const columns = transforms.reduce((result, transform) => transform?.(result) ?? result, given);

			// закреплённые всегда первые, порядок внутри каждой части прежний
			return columns.some(({ pinned }) => pinned)
				? [...columns.filter(({ pinned }) => pinned), ...columns.filter(({ pinned }) => !pinned)]
				: columns;
		},
		[given, transforms]
	);
}
