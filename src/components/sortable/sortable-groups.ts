import type { SortableKey } from './sortable';

export interface SortablePlaceholder {
	index: number;
	height: number;
}

export interface SortablePreview {
	item: unknown;
	key: SortableKey;
	index: number;
	dragging: boolean;
	focusHandle: boolean;
}

export interface SortableMovePayload {
	item: unknown;
	key: SortableKey;
	from: SortableKey;
	index: number;
}

export interface SortableListRecord {
	id: string;
	getRoot: () => HTMLElement | null;
	getListId: () => SortableKey | undefined;
	getKeys: () => SortableKey[];
	getCanDrop: (item: unknown, from: SortableKey) => boolean;
	getSortWithin: () => boolean;
	isBusy: () => boolean;
	isDisabled: () => boolean;
	setPlaceholder: (placeholder: SortablePlaceholder | null) => void;
	setKeyboardPreview: (preview: SortablePreview | null) => void;
	setPendingPreview: (preview: SortablePreview | null, operation?: object) => void;
	receiveMove: (payload: SortableMovePayload) => void | Promise<unknown>;
}

const groups = new Map<string, Set<SortableListRecord>>();

/** Регистрирует список в группе для переноса между связанными списками. */
export function registerSortableList(group: string, record: SortableListRecord): () => void {
	const records = groups.get(group) ?? new Set<SortableListRecord>();

	records.add(record);
	groups.set(group, records);

	return () => {
		records.delete(record);

		if (!records.size) {
			groups.delete(group);
		}
	};
}

/** Списки группы в порядке регистрации. */
export function getSortableLists(group: string): readonly SortableListRecord[] {
	return [...groups.get(group) ?? []];
}
