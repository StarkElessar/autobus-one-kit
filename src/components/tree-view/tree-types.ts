export type TreeKey = string | number;
export type TreeDropPosition = 'before' | 'inside' | 'after';

export interface TreeItemState {
	/** 0 у корневых. */
	level: number;
	/** `getChildren` вернула непустой массив. */
	hasChildren: boolean;
	expanded: boolean;
	selected: boolean;
	checked: boolean;
	indeterminate: boolean;
}

export interface TreeDropEvent<T> {
	node: T;
	target: T;
	position: TreeDropPosition;
}

export interface TreeCheckedDetails {
	indeterminateKeys: readonly TreeKey[];
}
