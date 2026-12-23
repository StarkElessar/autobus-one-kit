import type { ListEntry } from '#internal/list';

import type { TreeKey } from '../tree-view';
import type { TreeCheckState } from '../tree-view/tree-check-state';

/** Проставляет флажки строкам множественного дерева: состояние по checkChildren или по ключам. */
export function applyTreeCheck<T>(
	entries: ListEntry<T>[],
	multiple: boolean,
	checkChildren: boolean,
	checkState: TreeCheckState | null,
	checkedSet: ReadonlySet<TreeKey>
): ListEntry<T>[] {
	if (!multiple) {
		return entries;
	}

	return entries.map((entry) => {
		if (!entry.tree) {
			return entry;
		}

		let check: 'true' | 'false' | 'mixed';

		if (checkChildren && checkState) {
			const mark = checkState.stateByKey.get(entry.id);

			check = mark?.indeterminate ? 'mixed' : mark?.checked ? 'true' : 'false';
		}
		else {
			check = checkedSet.has(entry.id) ? 'true' : 'false';
		}

		return { ...entry, tree: { ...entry.tree, check } };
	});
}
