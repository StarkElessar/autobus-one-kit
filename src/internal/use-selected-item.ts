import { useMemo } from 'react';

import type { ListEntry, ListId } from './list';
import { useControllableValue } from './use-controllable-value';
import { type ItemGetters, useItems } from './use-items';

interface SelectedItemOptions<T> extends ItemGetters<T> {
	value: ListId | null | undefined;
	defaultValue: ListId | null;
	/** Выбранный пункт, если среди `items` его может не быть. */
	selectedItem: T | null | undefined;
	onSelect: (id: ListId | null, item: T | null) => void;
}

/** Пункты списка и выбранный из них. */
export function useSelectedItem<T>({
	value: ownValue,
	defaultValue,
	selectedItem,
	onSelect,
	...getters
}: SelectedItemOptions<T>) {
	const [value, setValue] = useControllableValue({
		value: ownValue,
		defaultValue,
		onValueChange: (next) => {
			onSelect(next, next === null ? null : find(next)?.item ?? null);
		}
	});
	const ids = useMemo(() => value === null ? [] : [value], [value]);
	const selectedItems = useMemo(
		() => selectedItem === null || selectedItem === undefined ? undefined : [selectedItem],
		[selectedItem]
	);
	const { entries, find, remember } = useItems(getters, ids, selectedItems);

	return {
		value,
		/** Название выбранного. Если его нигде нет, ключ. */
		text: value === null ? null : find(value)?.text ?? String(value),
		entries,
		selected: useMemo(() => new Set(ids), [ids]),
		select: (entry: ListEntry<T> | null) => {
			if (entry) {
				remember(entry);
			}

			setValue(entry?.id ?? null);
		}
	};
}
