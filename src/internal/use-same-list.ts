import { useState } from 'react';

/** Прежний массив, пока в нём те же элементы. Нужен там, где массив собирают при каждой отрисовке. */
export function useSameList<T>(list: readonly T[]) {
	const [known, setKnown] = useState(list);
	const hasSameLength = known.length === list.length;
	const hasSameItems = known.every((item, index) => item === list[index]);

	if (hasSameLength && hasSameItems) {
		return known;
	}

	setKnown(list);

	return list;
}
