import type { TreeDropPosition } from '../tree-view/tree-types';

export interface TreeListDropEvent<T> {
	row: T;
	target: T;
	position: TreeDropPosition;
}

/** Скрытая связь слоя дерева с раскладкой для переноса и кнопок раскрытия. */
export const treeLayoutKey: unique symbol = Symbol('treeLayout');
