import { useState } from 'react';

/** Пока идёт загрузка, страница часто передаёт пустой список. Прежние строки остаются, чтобы грид не схлопнулся и не мигнул. */
export function useGridRows<T>(rows: readonly T[], loading: boolean) {
	const [shown, setShown] = useState(rows);
	const isWaiting = loading && !rows.length;

	if (!isWaiting && shown !== rows) {
		setShown(rows);
	}

	return isWaiting ? shown : rows;
}
