import { useContext, useMemo } from 'react';

import { KitContext } from '#internal/kit-context';

import type { DataColumn, DataColumnsOptions } from './data-column';
import { toGridColumns } from './to-grid-columns';

/** Колонки с типами для `Grid`. Аргументы держите вне компонента или в `useMemo`: новые перерисовывают все видимые строки. */
export function useDataColumns<T>(
	columns: ReadonlyArray<DataColumn<T>>,
	{ empty, typeDefaults, sanitizeHtml }: DataColumnsOptions = {}
) {
	const kit = useContext(KitContext);

	return useMemo(
		() => toGridColumns(columns, { empty, typeDefaults, sanitizeHtml }, kit),
		[columns, empty, typeDefaults, sanitizeHtml, kit]
	);
}
