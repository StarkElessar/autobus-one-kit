import styles from './sortable.module.scss';

import cn from 'classnames';
import {
	type ComponentPropsWithRef,
	type KeyboardEvent as ReactKeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	type ReactNode,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState
} from 'react';

import { Icon } from '#components/icon';
import { gripVerticalIcon } from '#icons';
import { useTranslate } from '#internal/kit-context';
import { useMergedRef } from '#internal/use-merged-ref';

import {
	getSortableLists,
	registerSortableList,
	type SortableListRecord,
	type SortablePlaceholder,
	type SortablePreview
} from './sortable-groups';
import { useSortablePointerDrag } from './use-sortable-drag';

export type SortableKey = string | number;

export interface SortableItemState {
	handle: ReactNode;
	dragging: boolean;
	disabled: boolean;
}

export interface SortableReorderEvent<T> {
	item: T;
	key: SortableKey;
	oldIndex: number;
	newIndex: number;
}

export interface SortableMoveEvent<T> {
	item: T;
	key: SortableKey;
	from: SortableKey;
	to: SortableKey;
	index: number;
}

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onChange' | 'dangerouslySetInnerHTML'>;

export interface SortableProps<T> extends NativeProps {
	items: readonly T[];
	getKey: (item: T) => SortableKey;
	renderItem: (item: T, state: SortableItemState) => ReactNode;
	handle?: boolean | undefined;
	onReorder?: ((items: T[], event: SortableReorderEvent<T>) => void | Promise<unknown>) | undefined;
	group?: string | undefined;
	listId?: SortableKey | undefined;
	onMove?: ((event: SortableMoveEvent<T>) => void | Promise<unknown>) | undefined;
	canDrop?: ((item: T, from: SortableKey) => boolean) | undefined;
	sortWithin?: boolean | undefined;
	isItemDisabled?: ((item: T) => boolean) | undefined;
	disabled?: boolean | undefined;
}

interface PointerSession<T> {
	key: SortableKey;
	item: T;
	oldIndex: number;
	height: number;
	placement: { record: SortableListRecord; index: number } | null;
	placementKey: string;
	focusTarget: HTMLElement | null;
}

interface KeyboardSession<T> {
	key: SortableKey;
	item: T;
	oldIndex: number;
	sourceItems: readonly T[];
	sourceId: string;
	from: SortableKey | undefined;
	group: string | undefined;
	target: SortableListRecord;
	index: number;
	focusHandle: boolean;
}

type PendingState<T> =
	| { mode: 'order'; items: readonly T[]; operation: object }
	| { mode: 'move'; key: SortableKey; target: SortableListRecord; operation: object };

interface DisplayEntry<T> {
	item: T;
	key: SortableKey;
	dragging: boolean;
	hidden: boolean;
}

interface PendingPreviewState {
	operation: object;
	preview: SortablePreview;
}

interface FocusRequest {
	record: SortableListRecord;
	// если элемента в record нет (перенос отклонён), он вернулся сюда
	fallback?: SortableListRecord | undefined;
	key: SortableKey;
	handle: boolean;
}

const isPromise = (value: unknown): value is Promise<unknown> => (
	typeof value === 'object' && value !== null && 'then' in value && typeof value.then === 'function'
);

const trackPromise = (promise: Promise<unknown>, done: () => void) => {
	void promise.then(done, done);
};

const findPointerIndex = (record: SortableListRecord, draggedKey: SortableKey | undefined, y: number): number => {
	const root = record.getRoot();

	if (!root) {
		return 0;
	}

	const elements = [...root.querySelectorAll<HTMLElement>(':scope > [data-sortable-item]')];
	let index = 0;

	for (const element of elements) {
		if (draggedKey !== undefined && element.dataset.key === String(draggedKey)) {
			continue;
		}

		const rect = element.getBoundingClientRect();

		if (y < rect.top + rect.height / 2) {
			return index;
		}

		index += 1;
	}

	return index;
};

const focusItemInRoot = (root: HTMLElement, key: SortableKey, handle: boolean) => {
	const elements = [...root.querySelectorAll<HTMLElement>('[data-sortable-item]')];
	const item = elements.find((element) => element.dataset.key === String(key));

	if (!item) {
		return false;
	}

	const target = handle ? item.querySelector<HTMLElement>('[data-sortable-handle]') : item;

	if (target && document.activeElement !== target) {
		target.focus();
	}

	return true;
};

const canTargetAccept = (
	target: SortableListRecord,
	sourceId: string,
	item: unknown,
	from: SortableKey | undefined,
	groupName: string | undefined,
	checkCanDrop: boolean
) => {
	const root = target.getRoot();

	if (!root || !root.isConnected || target.isDisabled() || target.isBusy()) {
		return false;
	}

	if (target.id === sourceId) {
		return true;
	}

	if (from === undefined || groupName === undefined || !getSortableLists(groupName).includes(target)) {
		return false;
	}

	return !checkCanDrop || target.getCanDrop(item, from);
};

export function Sortable<T>({
	items,
	getKey,
	renderItem,
	handle = false,
	onReorder,
	group,
	listId,
	onMove,
	canDrop,
	sortWithin = true,
	isItemDisabled,
	disabled = false,
	className,
	onPointerDown: pageOnPointerDown,
	onKeyDown: pageOnKeyDown,
	ref,
	...rest
}: SortableProps<T>) {
	const translate = useTranslate();
	const startPointerDrag = useSortablePointerDrag();
	const instanceId = useId();
	const rootRef = useRef<HTMLDivElement>(null);
	const propsRef = useRef({
		items,
		getKey,
		onReorder,
		onMove,
		canDrop,
		sortWithin,
		isItemDisabled,
		disabled,
		group,
		listId,
		handle
	});
	const pointerSessionRef = useRef<PointerSession<T> | null>(null);
	const keyboardRef = useRef<KeyboardSession<T> | null>(null);
	const keyboardHandlerRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
	const keyboardCleanupRef = useRef<(() => void) | null>(null);
	const pendingTargetRef = useRef<SortableListRecord | null>(null);
	const mountedRef = useRef(true);
	const busyRef = useRef(false);
	const mergedRef = useMergedRef(rootRef, ref);
	const [placeholder, setPlaceholder] = useState<SortablePlaceholder | null>(null);
	const [keyboardPreview, setKeyboardPreview] = useState<SortablePreview | null>(null);
	const [pendingPreview, setPendingPreview] = useState<PendingPreviewState | null>(null);
	const [keyboardDrag, setKeyboardDrag] = useState<{ key: SortableKey } | null>(null);
	const [pointerDrag, setPointerDrag] = useState<{ key: SortableKey } | null>(null);
	const [pending, setPending] = useState<PendingState<T> | null>(null);
	const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
	const [focusNodeRequest, setFocusNodeRequest] = useState<{ node: HTMLElement } | null>(null);
	const [record] = useState<SortableListRecord>(() => ({
		id: instanceId,
		getRoot: () => rootRef.current,
		getListId: () => propsRef.current.listId,
		getKeys: () => propsRef.current.items.map((item) => propsRef.current.getKey(item)),
		getCanDrop: (item, from) => propsRef.current.canDrop ? propsRef.current.canDrop(item as T, from) : true,
		getSortWithin: () => propsRef.current.sortWithin,
		isBusy: () => busyRef.current,
		isDisabled: () => propsRef.current.disabled || Boolean(rootRef.current?.closest('fieldset:disabled')),
		setPlaceholder: (place) => {
			if (mountedRef.current) {
				setPlaceholder(place);
			}
		},
		setKeyboardPreview: (preview) => {
			if (mountedRef.current) {
				setKeyboardPreview(preview);
			}
		},
		setPendingPreview: (preview, operation) => {
			if (!mountedRef.current) {
				return;
			}

			if (preview === null) {
				setPendingPreview((current) => {
					if (current === null) {
						return null;
					}

					if (operation !== undefined && current.operation !== operation) {
						return current;
					}

					return null;
				});
				return;
			}

			setPendingPreview({ operation: operation ?? {}, preview });
		},
		receiveMove: (payload) => {
			const latest = propsRef.current;
			const to = latest.listId;

			if (to === undefined) {
				return undefined;
			}

			return latest.onMove?.({
				item: payload.item as T,
				key: payload.key,
				from: payload.from,
				to,
				index: payload.index
			});
		}
	}));
	const busy = pending !== null || pendingPreview !== null;
	const activePendingPreview = pendingPreview?.preview ?? null;
	const hasDropTarget = placeholder !== null || keyboardPreview !== null;

	const clearPlaceholders = () => {
		const groupName = propsRef.current.group;
		const records = groupName ? getSortableLists(groupName) : [record];

		for (const candidate of records) {
			candidate.setPlaceholder(null);
		}

		record.setPlaceholder(null);
	};

	const updatePointerPlacement = (x: number, y: number) => {
		const session = pointerSessionRef.current;

		if (!session) {
			return;
		}

		const latest = propsRef.current;
		const records = latest.group ? getSortableLists(latest.group) : [record];
		let target: SortableListRecord | null = null;

		for (const candidate of records) {
			const root = candidate.getRoot();

			if (!root) {
				continue;
			}

			const rect = root.getBoundingClientRect();

			if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
				target = candidate;

				break;
			}
		}

		let allowed = false;
		let index = 0;

		if (target) {
			const from = latest.listId ?? record.getListId();

			allowed = canTargetAccept(target, record.id, session.item, from, latest.group, true);

			if (allowed) {
				if (target.id === record.id) {
					index = latest.sortWithin ? findPointerIndex(target, session.key, y) : session.oldIndex;
				}
				else {
					index = findPointerIndex(target, undefined, y);
				}
			}
		}

		const placement = allowed && target ? { record: target, index } : null;
		const placementKey = placement ? `${placement.record.id}:${String(index)}` : '';

		if (placementKey === session.placementKey) {
			return;
		}

		session.placementKey = placementKey;
		session.placement = placement;

		for (const candidate of records) {
			if (placement && candidate.id === placement.record.id) {
				candidate.setPlaceholder({ index, height: session.height });
			}
			else {
				candidate.setPlaceholder(null);
			}
		}
	};

	const cancelPointerDrag = () => {
		const session = pointerSessionRef.current;

		clearPlaceholders();
		pointerSessionRef.current = null;
		setPointerDrag(null);

		if (session?.focusTarget) {
			setFocusNodeRequest({ node: session.focusTarget });
		}
	};

	const finishPointerDrop = () => {
		const session = pointerSessionRef.current;
		const placement = session?.placement ?? null;

		clearPlaceholders();
		pointerSessionRef.current = null;
		setPointerDrag(null);

		if (session?.focusTarget) {
			setFocusNodeRequest({ node: session.focusTarget });
		}

		if (!session || !placement) {
			return;
		}

		const latest = propsRef.current;
		const oldIndex = latest.items.findIndex((candidate) => latest.getKey(candidate) === session.key);

		if (oldIndex < 0) {
			return;
		}

		const item = latest.items[oldIndex];

		if (item === undefined) {
			return;
		}

		const key = session.key;
		const from = latest.listId ?? record.getListId();

		if (!canTargetAccept(placement.record, record.id, item, from, latest.group, true)) {
			return;
		}

		if (placement.record.id === record.id) {
			if (!latest.sortWithin) {
				return;
			}

			const rest = latest.items.filter((_, index) => index !== oldIndex);
			const newIndex = Math.min(Math.max(placement.index, 0), rest.length);

			if (newIndex === oldIndex) {
				return;
			}

			const next = [...rest.slice(0, newIndex), item, ...rest.slice(newIndex)];
			const result = latest.onReorder?.(next, { item, key, oldIndex, newIndex });

			if (isPromise(result)) {
				const operation = {};
				setPending({ mode: 'order', items: next, operation });
				trackPromise(
					result,
					() => {
						if (!mountedRef.current) {
							return;
						}

						setPending((current) => current?.operation === operation ? null : current);
					}
				);
			}

			return;
		}

		const target = placement.record;

		if (from === undefined) {
			return;
		}

		const result = target.receiveMove({ item, key, from, index: placement.index });

		if (isPromise(result)) {
			const operation = {};
			target.setPendingPreview({ item, key, index: placement.index, dragging: false, focusHandle: false }, operation);
			pendingTargetRef.current = target;
			setPending({ mode: 'move', key, target, operation });
			trackPromise(
				result,
				() => {
					target.setPendingPreview(null, operation);

					if (pendingTargetRef.current === target) {
						pendingTargetRef.current = null;
					}

					if (!mountedRef.current) {
						return;
					}

					setPending((current) => current?.operation === operation ? null : current);
				}
			);
		}
	};

	const detachKeyboardListener = () => {
		keyboardCleanupRef.current?.();
		keyboardCleanupRef.current = null;
	};

	const attachKeyboardListener = () => {
		detachKeyboardListener();
		const listener = (event: KeyboardEvent) => {
			keyboardHandlerRef.current(event);
		};

		document.addEventListener('keydown', listener, { capture: true });
		keyboardCleanupRef.current = () => {
			document.removeEventListener('keydown', listener, { capture: true });
		};
	};

	const moveKeyboardVertical = (delta: number) => {
		const session = keyboardRef.current;

		// в чужом списке место выбирается всегда, в своём только при sortWithin
		if (!session || (session.target.id === session.sourceId && !session.target.getSortWithin())) {
			return;
		}

		const length = session.target.id === session.sourceId
			? session.target.getKeys().length - 1
			: session.target.getKeys().length;
		const nextIndex = Math.min(Math.max(session.index + delta, 0), length);

		if (nextIndex === session.index) {
			return;
		}

		session.index = nextIndex;
		session.target.setKeyboardPreview({
			item: session.item,
			key: session.key,
			index: nextIndex,
			dragging: true,
			focusHandle: session.focusHandle
		});
	};

	const moveKeyboardHorizontal = (direction: -1 | 1) => {
		const session = keyboardRef.current;

		if (!session || !session.group) {
			return;
		}

		const currentRoot = session.target.getRoot();

		if (!currentRoot) {
			return;
		}

		const sorted = getSortableLists(session.group)
			.filter((candidate) => candidate.getRoot() !== null)
			.sort((first, second) => {
				const firstLeft = first.getRoot()?.getBoundingClientRect().left ?? 0;
				const secondLeft = second.getRoot()?.getBoundingClientRect().left ?? 0;

				return firstLeft - secondLeft;
			});
		const currentIndex = sorted.findIndex((candidate) => candidate.id === session.target.id);

		if (currentIndex < 0) {
			return;
		}

		const candidates = direction === 1 ? sorted.slice(currentIndex + 1) : sorted.slice(0, currentIndex).reverse();
		const from = session.from ?? record.getListId();

		if (from === undefined) {
			return;
		}

		let target: SortableListRecord | null = null;

		for (const candidate of candidates) {
			if (canTargetAccept(candidate, record.id, session.item, from, session.group, true)) {
				target = candidate;

				break;
			}
		}

		if (!target) {
			return;
		}

		const listLength = target.id === session.sourceId
			? target.getKeys().length - 1
			: target.getKeys().length;
		const nextIndex = target.id === session.sourceId && !target.getSortWithin()
			? session.oldIndex
			: Math.min(session.index, listLength);

		session.target.setKeyboardPreview(null);
		session.target = target;
		session.index = nextIndex;
		target.setKeyboardPreview({
			item: session.item,
			key: session.key,
			index: nextIndex,
			dragging: true,
			focusHandle: session.focusHandle
		});
	};

	const finishKeyboardDrag = (commit: boolean) => {
		const session = keyboardRef.current;

		if (!session) {
			return;
		}

		keyboardRef.current = null;
		detachKeyboardListener();
		session.target.setKeyboardPreview(null);
		setKeyboardDrag(null);

		if (!commit) {
			setFocusRequest({ record, key: session.key, handle: session.focusHandle });

			return;
		}

		const latest = propsRef.current;
		const key = session.key;
		const focusHandle = session.focusHandle;
		const oldIndex = latest.items.findIndex((candidate) => latest.getKey(candidate) === key);
		const item = latest.items[oldIndex];

		if (oldIndex < 0 || item === undefined) {
			return;
		}

		const from = session.from ?? latest.listId;
		const target = session.target;

		// исходный список мог уйти в другую группу, пока элемент несли
		const sameGroup = session.group === latest.group;

		if (!sameGroup || !canTargetAccept(target, record.id, item, from, latest.group, true)) {
			setFocusRequest({ record, key, handle: focusHandle });

			return;
		}

		if (target.id === record.id) {
			const rest = latest.items.filter((_, index) => index !== oldIndex);
			const newIndex = Math.min(Math.max(session.index, 0), rest.length);

			if (!latest.sortWithin || newIndex === oldIndex) {
				setFocusRequest({ record, key, handle: focusHandle });

				return;
			}

			const next = [...rest.slice(0, newIndex), item, ...rest.slice(newIndex)];
			const result = latest.onReorder?.(next, { item, key, oldIndex, newIndex });

			if (isPromise(result)) {
				const operation = {};
				setPending({ mode: 'order', items: next, operation });
				trackPromise(
					result,
					() => {
						if (!mountedRef.current) {
							return;
						}

						setPending((current) => current?.operation === operation ? null : current);
						setFocusRequest({ record, key, handle: focusHandle });
					}
				);
			}

			setFocusRequest({ record, key, handle: focusHandle });

			return;
		}

		if (from === undefined) {
			setFocusRequest({ record, key, handle: focusHandle });

			return;
		}

		const result = target.receiveMove({ item, key, from, index: session.index });

		if (isPromise(result)) {
			const operation = {};
			target.setPendingPreview({ item, key, index: session.index, dragging: false, focusHandle: false }, operation);
			pendingTargetRef.current = target;
			setPending({ mode: 'move', key, target, operation });
			trackPromise(
				result,
				() => {
					target.setPendingPreview(null, operation);

					if (pendingTargetRef.current === target) {
						pendingTargetRef.current = null;
					}

					if (!mountedRef.current) {
						return;
					}

					setPending((current) => current?.operation === operation ? null : current);
					setFocusRequest({ record: target, fallback: record, key, handle: focusHandle });
				}
			);
		}

		setFocusRequest({ record: target, fallback: record, key, handle: focusHandle });
	};

	const handleKeyboardDocument = (event: KeyboardEvent) => {
		const session = keyboardRef.current;

		if (!session) {
			return;
		}

		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			finishKeyboardDrag(false);

			return;
		}

		if (event.key === ' ' || event.key === 'Enter') {
			event.preventDefault();
			event.stopPropagation();
			finishKeyboardDrag(true);

			return;
		}

		if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
			event.preventDefault();
			event.stopPropagation();
			moveKeyboardVertical(event.key === 'ArrowDown' ? 1 : -1);

			return;
		}

		if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
			event.preventDefault();
			event.stopPropagation();
			moveKeyboardHorizontal(event.key === 'ArrowRight' ? 1 : -1);
		}
	};

	const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 || disabled || busy || keyboardDrag !== null) {
			return;
		}

		const target = event.target;

		if (!(target instanceof Element) || target.closest('fieldset:disabled')) {
			return;
		}

		const itemElement = target.closest<HTMLElement>('[data-sortable-item]');

		if (!itemElement || !event.currentTarget.contains(itemElement) || itemElement.hasAttribute('data-disabled')) {
			return;
		}

		const keyString = itemElement.dataset.key;

		if (keyString === undefined) {
			return;
		}

		const oldIndex = items.findIndex((candidate) => String(getKey(candidate)) === keyString);
		const item = items[oldIndex];

		if (item === undefined) {
			return;
		}

		const key = getKey(item);
		const handleElement = target.closest('[data-sortable-handle]');
		const isHandle = handleElement !== null && itemElement.contains(handleElement);

		if (handle && !isHandle) {
			return;
		}

		if (!handle) {
			const control = target.closest('input, textarea, select, button, a, label, [contenteditable], [data-check-control]');

			if (control && itemElement.contains(control)) {
				return;
			}
		}

		const activeElement = document.activeElement;
		let focusTarget = activeElement instanceof HTMLElement && itemElement.contains(activeElement)
			? activeElement
			: null;

		startPointerDrag(event, {
			isHandle,
			itemElement,
			rootElement: event.currentTarget,
			ghostClassName: styles.ghost ?? '',
			onActivate: (x, y) => {
				const currentActive = document.activeElement;

				if (currentActive instanceof HTMLElement && itemElement.contains(currentActive)) {
					focusTarget = currentActive;
				}

				pointerSessionRef.current = {
					key,
					item,
					oldIndex,
					height: itemElement.getBoundingClientRect().height,
					placement: null,
					placementKey: '',
					focusTarget
				};
				setPointerDrag({ key });
				updatePointerPlacement(x, y);
			},
			onMove: (x, y) => {
				updatePointerPlacement(x, y);
			},
			onDrop: () => {
				finishPointerDrop();
			},
			onCancel: () => {
				cancelPointerDrag();
			}
		});
	};

	const handleRootKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		if (event.defaultPrevented || keyboardRef.current !== null || disabled || busy || pointerDrag !== null) {
			return;
		}

		if (event.key !== ' ' && event.key !== 'Enter') {
			return;
		}

		const target = event.target;

		if (!(target instanceof Element) || target.closest('fieldset:disabled')) {
			return;
		}

		const itemElement = target.closest<HTMLElement>('[data-sortable-item]');

		if (!itemElement || !event.currentTarget.contains(itemElement) || itemElement.hasAttribute('data-disabled')) {
			return;
		}

		const handleElement = target.closest('[data-sortable-handle]');
		const isHandleTarget = handleElement !== null && itemElement.contains(handleElement);

		if (handle) {
			if (!isHandleTarget) {
				return;
			}
		}
		else if (target !== itemElement) {
			return;
		}

		const keyString = itemElement.dataset.key;

		if (keyString === undefined) {
			return;
		}

		const oldIndex = items.findIndex((candidate) => String(getKey(candidate)) === keyString);
		const item = items[oldIndex];

		if (item === undefined) {
			return;
		}

		event.preventDefault();
		event.stopPropagation();

		const key = getKey(item);
		const focusHandle = handle && isHandleTarget;
		const session: KeyboardSession<T> = {
			key,
			item,
			oldIndex,
			sourceItems: items,
			sourceId: instanceId,
			from: listId,
			group,
			target: record,
			index: oldIndex,
			focusHandle
		};

		keyboardRef.current = session;
		setKeyboardDrag({ key });
		record.setKeyboardPreview({
			item,
			key,
			index: oldIndex,
			dragging: true,
			focusHandle
		});
		attachKeyboardListener();
	};

	const handleRootPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		pageOnPointerDown?.(event);

		if (!event.defaultPrevented) {
			handlePointerDown(event);
		}
	};

	const handleRootKeyDownEvent = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		pageOnKeyDown?.(event);

		if (!event.defaultPrevented) {
			handleRootKeyDown(event);
		}
	};

	let entries: DisplayEntry<T>[] = [];

	if (pending?.mode === 'order') {
		entries = pending.items.map((item) => ({
			item,
			key: getKey(item),
			dragging: false,
			hidden: false
		}));
	}
	else {
		const pendingMoveKey = pending?.mode === 'move' ? pending.key : null;
		const keyboardKey = keyboardDrag?.key ?? null;

		for (const item of items) {
			const key = getKey(item);

			if (pendingMoveKey !== null && key === pendingMoveKey) {
				continue;
			}

			if (keyboardKey !== null && key === keyboardKey) {
				continue;
			}

			if (activePendingPreview !== null && key === activePendingPreview.key) {
				continue;
			}

			const isPointerDragged = pointerDrag !== null && pointerDrag.key === key;

			entries.push({
				item,
				key,
				dragging: isPointerDragged,
				hidden: isPointerDragged
			});
		}

		if (keyboardPreview !== null) {
			const index = Math.min(Math.max(keyboardPreview.index, 0), entries.length);

			entries.splice(index, 0, {
				item: keyboardPreview.item as T,
				key: keyboardPreview.key,
				dragging: true,
				hidden: false
			});
		}

		if (activePendingPreview !== null) {
			const index = Math.min(Math.max(activePendingPreview.index, 0), entries.length);

			entries.splice(index, 0, {
				item: activePendingPreview.item as T,
				key: activePendingPreview.key,
				dragging: false,
				hidden: false
			});
		}
	}

	const renderEntry = (entry: DisplayEntry<T>) => {
		const itemDisabled = disabled || Boolean(isItemDisabled?.(entry.item));
		const handleNode = handle ? (
			<span
				role='button'
				data-sortable-handle
				tabIndex={itemDisabled ? -1 : 0}
				aria-label={translate('sortableHandle')}
				aria-disabled={itemDisabled || undefined}
				className={styles.handle}
			>
				<Icon icon={gripVerticalIcon}/>
			</span>
		) : null;

		return (
			<div
				key={String(entry.key)}
				role='listitem'
				data-sortable-item
				data-key={String(entry.key)}
				data-dragging={entry.dragging || undefined}
				data-disabled={itemDisabled || undefined}
				tabIndex={handle ? undefined : itemDisabled ? -1 : 0}
				className={cn(styles.item, entry.hidden && styles.hidden)}
			>
				{renderItem(entry.item, { handle: handleNode, dragging: entry.dragging, disabled: itemDisabled })}
			</div>
		);
	};

	const content: ReactNode[] = [];
	let visibleCount = 0;
	let placeholderPlaced = false;

	for (const entry of entries) {
		if (placeholder && !placeholderPlaced && !entry.hidden && visibleCount === placeholder.index) {
			content.push(
				<div
					key='__sortable-placeholder__'
					data-sortable-placeholder
					className={styles.placeholder}
					style={{ height: placeholder.height }}
				/>
			);
			placeholderPlaced = true;
		}

		content.push(renderEntry(entry));

		if (!entry.hidden) {
			visibleCount += 1;
		}
	}

	if (placeholder && !placeholderPlaced) {
		content.push(
			<div
				key='__sortable-placeholder__'
				data-sortable-placeholder
				className={styles.placeholder}
				style={{ height: placeholder.height }}
			/>
		);
	}

	useLayoutEffect(
		() => {
			propsRef.current = {
				items,
				getKey,
				onReorder,
				onMove,
				canDrop,
				sortWithin,
				isItemDisabled,
				disabled,
				group,
				listId,
				handle
			};
		},
		[items, getKey, onReorder, onMove, canDrop, sortWithin, isItemDisabled, disabled, group, listId, handle]
	);

	useLayoutEffect(
		() => {
			busyRef.current = busy;
		},
		[busy]
	);

	useLayoutEffect(() => {
		keyboardHandlerRef.current = handleKeyboardDocument;
	});

	useEffect(
		() => {
			if (!group) {
				return;
			}

			return registerSortableList(group, record);
		},
		[group, record]
	);

	useEffect(
		() => {
			mountedRef.current = true;

			return () => {
				mountedRef.current = false;
				keyboardCleanupRef.current?.();
				keyboardCleanupRef.current = null;

				const session = keyboardRef.current;

				if (session) {
					session.target.setKeyboardPreview(null);
					keyboardRef.current = null;
				}

				pendingTargetRef.current?.setPendingPreview(null);
				pendingTargetRef.current = null;

				const groupName = propsRef.current.group;
				const records = groupName ? getSortableLists(groupName) : [record];

				for (const candidate of records) {
					candidate.setPlaceholder(null);
				}

				record.setPlaceholder(null);
				pointerSessionRef.current = null;
			};
		},
		[record]
	);

	useEffect(
		() => {
			if (!keyboardPreview?.dragging) {
				return;
			}

			const root = rootRef.current;

			if (root) {
				focusItemInRoot(root, keyboardPreview.key, keyboardPreview.focusHandle);
			}
		},
		[keyboardPreview]
	);

	useEffect(
		() => {
			if (!focusRequest) {
				return;
			}

			const root = focusRequest.record.getRoot();
			const fallbackRoot = focusRequest.fallback?.getRoot();

			if (root && focusItemInRoot(root, focusRequest.key, focusRequest.handle)) {
				return;
			}

			if (fallbackRoot) {
				focusItemInRoot(fallbackRoot, focusRequest.key, focusRequest.handle);
			}
		},
		[focusRequest]
	);

	useEffect(
		() => {
			if (!focusNodeRequest) {
				return;
			}

			const { node } = focusNodeRequest;

			if (node.isConnected && document.activeElement !== node) {
				node.focus();
			}
		},
		[focusNodeRequest]
	);

	return (
		<div
			{...rest}
			ref={mergedRef}
			role='list'
			className={cn(styles.root, className)}
			data-group={group}
			data-handle={handle || undefined}
			data-disabled={disabled || undefined}
			data-busy={busy || undefined}
			data-drop-target={hasDropTarget || undefined}
			onPointerDown={handleRootPointerDown}
			onKeyDown={handleRootKeyDownEvent}
		>
			{content}
		</div>
	);
}
