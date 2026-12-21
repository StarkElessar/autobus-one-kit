import { useEffect, useRef, useState } from 'react';

import type { ListViewKey } from './list-view';

interface ListSelectionOptions<T> {
	items: readonly T[];
	getKey: (item: T) => ListViewKey;
	selectable: boolean;
	disabled: boolean;
	loading: boolean;
	selectedKey: ListViewKey | null | undefined;
	defaultSelectedKey: ListViewKey | null | undefined;
	onSelectedKeyChange: ((key: ListViewKey | null, item: T | null) => void) | undefined;
}

export interface ListSelection<T> {
	selectedIndex: number;
	select: (key: ListViewKey, item: T) => void;
}

/** Выбор записи: им управляет страница или сам список. Пропавший выбор снимается один раз (LV-8). */
export function useListSelection<T>({
	items,
	getKey,
	selectable,
	disabled,
	loading,
	selectedKey: controlledKey,
	defaultSelectedKey,
	onSelectedKeyChange
}: ListSelectionOptions<T>): ListSelection<T> {
	const [ownKey, setOwnKey] = useState<ListViewKey | null>(defaultSelectedKey ?? null);
	const selectedKey = controlledKey === undefined ? ownKey : controlledKey;
	const selectedIndex = selectedKey === null ? -1 : items.findIndex((item) => getKey(item) === selectedKey);
	const missingKeyRef = useRef<ListViewKey | null>(null);

	useEffect(
		() => {
			if (loading) {
				return;
			}

			if (selectedKey === null) {
				missingKeyRef.current = null;

				return;
			}

			if (items.some((item) => getKey(item) === selectedKey)) {
				missingKeyRef.current = null;

				return;
			}

			if (missingKeyRef.current === selectedKey) {
				return;
			}

			// Помним ключ: перерисовка страницы не должна повторять сообщение о той же пропаже
			missingKeyRef.current = selectedKey;
			setOwnKey(null);
			onSelectedKeyChange?.(null, null);
		},
		[getKey, items, loading, onSelectedKeyChange, selectedKey]
	);

	return {
		selectedIndex,
		select: (key: ListViewKey, item: T) => {
			if (!selectable || disabled || loading || selectedKey === key) {
				return;
			}

			setOwnKey(key);
			onSelectedKeyChange?.(key, item);
		}
	};
}
