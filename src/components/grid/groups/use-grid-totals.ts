import { useState } from 'react';

import type { GridFeature } from '../table/feature';

import type { GridTotals } from './grid-totals';

const hasValues = (totals: GridTotals | null | undefined) => Object.keys(totals ?? {}).length > 0;

/** Общие итоги с сервера. Прежние итоги стирает `null`, а пустой ответ и `undefined` во время загрузки оставляют. */
export function useGridTotals<T>(totals: GridTotals | null | undefined): GridFeature<T> {
	const [shown, setShown] = useState(totals);

	// по содержимому: страница может собирать объект заново при каждой отрисовке
	if ((totals === null || hasValues(totals)) && JSON.stringify(totals) !== JSON.stringify(shown)) {
		setShown(totals);
	}

	return {
		renderFooter: ({ id, total }) => {
			if (!total) {
				return undefined;
			}

			// итогов ещё не было: строка под них уже стоит, чтобы грид потом не прыгнул
			return shown && hasValues(shown) ? total(shown[id] ?? 0) : null;
		}
	};
}
