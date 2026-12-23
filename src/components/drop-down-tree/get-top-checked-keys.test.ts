import { expect, test } from 'vitest';

import type { TreeKey } from '../tree-view';

import { getAncestorKeys } from './get-ancestor-keys';
import { getTopCheckedKeys } from './get-top-checked-keys';

test('DR-7: цепочка из 20 000 уровней, отмечены все, checkChildren', () => {
	const nodesByKey = new Map<TreeKey, { parentKey: TreeKey | null }>();
	const stateByKey = new Map<TreeKey, { checked: boolean }>();
	const checkedKeys: TreeKey[] = [];
	const count = 20000;

	for (let id = 0; id < count; id++) {
		nodesByKey.set(id, { parentKey: id === 0 ? null : id - 1 });
		stateByKey.set(id, { checked: true });
		checkedKeys.push(id);
	}

	const tops = getTopCheckedKeys({ checkedKeys, stateByKey, nodesByKey });

	expect(tops).toEqual([0]);

	const ancestors = getAncestorKeys({ keys: [count - 1], nodesByKey });

	expect(ancestors).toHaveLength(count - 1);
	expect(ancestors[0]).toBe(0);
	expect(ancestors[count - 2]).toBe(count - 2);
});
