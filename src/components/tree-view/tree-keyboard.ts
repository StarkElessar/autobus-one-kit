import type { TreeFlatResult, TreeFlatRow } from './flatten-tree';
import type { TreeKey } from './tree-types';

export type TreeKeyCommand =
	| { kind: 'move'; index: number }
	| { kind: 'expand'; key: TreeKey }
	| { kind: 'collapse'; key: TreeKey }
	| { kind: 'activate' }
	| { kind: 'toggle-check'; key: TreeKey };

/** Что сделает клавиша, когда фокус стоит на строке дерева. */
export function getTreeKeyCommand<T>(
	key: string,
	row: TreeFlatRow<T>,
	flat: TreeFlatResult<T>,
	checkboxes: boolean
): TreeKeyCommand | null {
	const currentIndex = flat.indexByKey.get(row.key);

	if (currentIndex === undefined) {
		return null;
	}

	switch (key) {
		case 'ArrowDown':
			return currentIndex < flat.rows.length - 1 ? { kind: 'move', index: currentIndex + 1 } : null;
		case 'ArrowUp':
			return currentIndex > 0 ? { kind: 'move', index: currentIndex - 1 } : null;
		case 'Home':
			return flat.rows.length > 0 ? { kind: 'move', index: 0 } : null;
		case 'End':
			return flat.rows.length > 0 ? { kind: 'move', index: flat.rows.length - 1 } : null;
		case 'ArrowRight': {
			if (!row.hasChildren) {
				return null;
			}

			if (!row.expanded) {
				return { kind: 'expand', key: row.key };
			}

			const nextRow = flat.rows[currentIndex + 1];

			return nextRow && nextRow.parentKey === row.key ? { kind: 'move', index: currentIndex + 1 } : null;
		}
		case 'ArrowLeft': {
			if (row.expanded) {
				return { kind: 'collapse', key: row.key };
			}

			if (row.parentKey !== null) {
				const parentIndex = flat.indexByKey.get(row.parentKey);

				if (parentIndex !== undefined) {
					return { kind: 'move', index: parentIndex };
				}
			}

			return null;
		}
		case 'Enter':
			return { kind: 'activate' };
		case ' ':
			return checkboxes ? { kind: 'toggle-check', key: row.key } : { kind: 'activate' };
		default:
			return null;
	}
}
