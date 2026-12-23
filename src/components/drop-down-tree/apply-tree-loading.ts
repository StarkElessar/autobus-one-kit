import type { ListEntry } from '#internal/list';

import type { TreeKey } from '../tree-view';

/** Добавляет раскрытым строкам признак загрузки ветки. Без загрузок массив остаётся прежним. */
export function applyTreeLoading<T>(
	entries: ListEntry<T>[],
	loadingKeys: ReadonlySet<TreeKey>
): ListEntry<T>[] {
	if (loadingKeys.size === 0) {
		return entries;
	}

	return entries.map((entry) => {
		if (!entry.tree?.expanded || !loadingKeys.has(entry.id)) {
			return entry;
		}

		return { ...entry, tree: { ...entry.tree, isLoading: true } };
	});
}
