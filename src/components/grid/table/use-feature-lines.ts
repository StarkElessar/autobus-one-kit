import { useMemo } from 'react';

import { useSameList } from '#internal/use-same-list';

import type { GridColumn } from './column';
import type { GridFeature } from './feature';
import type { GridLines } from './grid-line';

/** Строки данных вместе со строками, которые добавили слои. */
export function useFeatureLines<T>(
	rows: readonly T[],
	columns: ReadonlyArray<GridColumn<T>>,
	features: ReadonlyArray<GridFeature<T>>
) {
	const transforms = useSameList(features.map(({ lines }) => lines));

	return useMemo(
		() => transforms.reduce<GridLines<T>>((result, transform) => transform?.(result, columns) ?? result, rows),
		[rows, columns, transforms]
	);
}
