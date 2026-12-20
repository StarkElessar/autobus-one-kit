import { useState } from 'react';

import type { GridFeature } from '../table/feature';

import type { GridTotals } from './grid-totals';

const isEmpty = (totals: GridTotals | null | undefined) => !totals || !Object.keys(totals).length;

/** Общие итоги с сервера. Пустой ответ и новая загрузка прежние итоги не стирают. */
export function useGridTotals<T>(totals: GridTotals | null | undefined): GridFeature<T> {
	const [shown, setShown] = useState(totals);

	// по содержимому: страница может собирать объект заново при каждой отрисовке
	if (!isEmpty(totals) && JSON.stringify(totals) !== JSON.stringify(shown)) {
		setShown(totals);
	}

	return {
		renderFooter: ({ id, total }) => {
			if (!total) {
				return undefined;
			}

			// итогов ещё не было: строка под них уже стоит, чтобы грид потом не прыгнул
			return shown && !isEmpty(shown) ? total(shown[id] ?? 0) : null;
		}
	};
}
