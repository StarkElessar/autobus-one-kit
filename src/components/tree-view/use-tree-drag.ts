import styles from './tree-view.module.scss';

import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from 'react';

import { autoScrollAt } from '#internal/auto-scroll';
import { listenTouchHold } from '#internal/listen-touch-hold';

import type { TreeFlatResult, TreeFlatRow } from './flatten-tree';
import { isInDisabledFieldset } from './is-in-disabled-fieldset';
import { isTreeControl } from './is-tree-control';
import type { TreeDropEvent, TreeDropPosition, TreeKey } from './tree-types';

/** Сдвиг указателя, после которого строка начинает перетаскиваться. */
const threshold = 4;
/** Задержка над свёрнутым узлом, после которой он раскрывается. */
const expandDelay = 500;

interface TreeDragOptions<T> {
	enabled: boolean;
	scrollerRef: RefObject<HTMLElement | null>;
	flat: TreeFlatResult<T>;
	getText: (node: T) => string;
	canDrop?: ((node: T, target: T, position: TreeDropPosition) => boolean) | undefined;
	onDrop?: ((event: TreeDropEvent<T>) => void) | undefined;
	onExpand: (key: TreeKey) => void;
	/** Какой узел несут; `null`: никакого. */
	onDraggingKeyChange: (key: TreeKey | null) => void;
}

export interface TreeDropTarget {
	key: TreeKey;
	position: TreeDropPosition;
	allowed: boolean;
}

export interface TreeDragResult {
	dropTarget: TreeDropTarget | null;
	onPointerDown: (key: TreeKey, event: ReactPointerEvent<HTMLDivElement>) => void;
}

interface InternalDrop<T> {
	key: TreeKey;
	node: T;
	position: TreeDropPosition;
	allowed: boolean;
}

/** Перетаскивание строк дерева указателем: порог, призрак, позиция, автопрокрутка и раскрытие. */
export function useTreeDrag<T>(options: TreeDragOptions<T>): TreeDragResult {
	const optionsRef = useRef(options);
	const cleanupRef = useRef<(() => void) | null>(null);
	const [dropTarget, setDropTarget] = useState<TreeDropTarget | null>(null);

	const startDrag = useCallback(
		(key: TreeKey, event: ReactPointerEvent<HTMLDivElement>) => {
			const currentOptions = optionsRef.current;

			if (
				!currentOptions.enabled
				|| event.button !== 0
				|| isTreeControl(event.target, event.currentTarget)
				|| isInDisabledFieldset(event.currentTarget)
			) {
				return;
			}

			const startRow = currentOptions.flat.rowByKey.get(key);

			if (!startRow) {
				return;
			}

			cleanupRef.current?.();

			const captureElement = event.currentTarget;
			const { pointerId, pointerType } = event;
			const startX = event.clientX;
			const startY = event.clientY;
			const abort = new AbortController();
			const { signal } = abort;
			let ended = false;
			let active = false;
			let frame = 0;
			let expandTimer = 0;
			let expandKey: TreeKey | null = null;
			let ghost: HTMLDivElement | null = null;
			let previousCursor = '';
			let cursorChanged = false;
			let currentDrop: InternalDrop<T> | null = null;
			/** С какими настройками проверено `currentDrop`: с теми же `canDrop` второй раз не спрашивают. */
			let checkedOptions: TreeDragOptions<T> | null = null;
			let lastX = startX;
			let lastY = startY;

			try {
				captureElement.setPointerCapture(pointerId);
			}
			catch {
				// у синтетического события указатель не активен: слушателей на document достаточно
			}

			const clearExpandTimer = () => {
				if (expandTimer) {
					window.clearTimeout(expandTimer);
					expandTimer = 0;
				}

				expandKey = null;
			};

			const setDrop = (next: InternalDrop<T> | null) => {
				const previous = currentDrop;

				if (next === null) {
					if (previous !== null) {
						currentDrop = null;
						setDropTarget(null);
					}

					return;
				}

				if (
					previous
					&& previous.key === next.key
					&& previous.position === next.position
					&& previous.allowed === next.allowed
				) {
					return;
				}

				currentDrop = next;
				setDropTarget({ key: next.key, position: next.position, allowed: next.allowed });
			};

			const finish = (clearState: boolean) => {
				if (ended) {
					return;
				}

				ended = true;
				abort.abort();
				window.cancelAnimationFrame(frame);
				clearExpandTimer();
				ghost?.remove();
				ghost = null;
				currentDrop = null;

				if (cursorChanged) {
					document.body.style.cursor = previousCursor;
					cursorChanged = false;
				}

				try {
					if (captureElement.hasPointerCapture(pointerId)) {
						captureElement.releasePointerCapture(pointerId);
					}
				}
				catch {
					// указатель уже отпущен
				}

				if (cleanupRef.current === stop) {
					cleanupRef.current = null;
				}

				if (clearState) {
					optionsRef.current.onDraggingKeyChange(null);
					setDropTarget(null);
				}
			};

			const stop = () => {
				finish(true);
			};

			cleanupRef.current = stop;

			const suppressClick = () => {
				const controller = new AbortController();

				document.addEventListener(
					'click',
					(clickEvent) => {
						clickEvent.preventDefault();
						clickEvent.stopPropagation();
						controller.abort();
					},
					{ capture: true, signal: controller.signal }
				);
				window.setTimeout(
					() => {
						controller.abort();
					},
					0
				);
			};

			const isDescendant = (row: TreeFlatRow<T>, latest: TreeDragOptions<T>) => {
				let parentKey = row.parentKey;

				while (parentKey !== null) {
					if (parentKey === key) {
						return true;
					}

					const parentRow = latest.flat.rowByKey.get(parentKey);

					parentKey = parentRow?.parentKey ?? null;
				}

				return false;
			};

			const isOwn = (row: TreeFlatRow<T>, latest: TreeDragOptions<T>) => row.key === key || isDescendant(row, latest);

			const isAllowed = (draggedNode: T, row: TreeFlatRow<T>, position: TreeDropPosition, latest: TreeDragOptions<T>) =>
				!isOwn(row, latest) && (latest.canDrop ? latest.canDrop(draggedNode, row.node, position) : true);

			const updateDrop = (x: number, y: number) => {
				const latest = optionsRef.current;
				const element = document.elementFromPoint(x, y);
				const itemElement = element?.closest<HTMLElement>('[data-tree-item]');
				const scroller = latest.scrollerRef.current;

				if (!itemElement || !scroller || !scroller.contains(itemElement)) {
					clearExpandTimer();
					setDrop(null);

					return;
				}

				const keyText = itemElement.dataset.key;
				const row = keyText === undefined ? undefined : latest.flat.rowByTextKey.get(keyText);

				if (!row) {
					clearExpandTimer();
					setDrop(null);

					return;
				}

				const rect = itemElement.getBoundingClientRect();
				const ratio = rect.height > 0 ? (y - rect.top) / rect.height : 0.5;
				const position: TreeDropPosition = ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside';

				if (currentDrop?.key === row.key && currentDrop.position === position && checkedOptions === latest) {
					return;
				}

				checkedOptions = latest;
				const draggedNode = latest.flat.rowByKey.get(key)?.node ?? startRow.node;
				const allowed = isAllowed(draggedNode, row, position, latest);

				setDrop({
					key: row.key,
					node: row.node,
					position,
					allowed
				});

				// раскрывается и тот узел, куда класть нельзя: разрешённое место может быть внутри
				if (!isOwn(row, latest) && row.hasChildren && !row.expanded) {
					if (expandKey !== row.key) {
						clearExpandTimer();
						expandKey = row.key;
						expandTimer = window.setTimeout(
							() => {
								expandTimer = 0;

								if (ended) {
									return;
								}

								const now = optionsRef.current;
								const expandRow = now.flat.rowByKey.get(row.key);

								if (expandRow && expandRow.hasChildren && !expandRow.expanded) {
									now.onExpand(row.key);
								}
							},
							expandDelay
						);
					}
				}
				else {
					clearExpandTimer();
				}
			};

			const tick = () => {
				if (ended || !active) {
					return;
				}

				const scroller = optionsRef.current.scrollerRef.current;

				if (scroller) {
					autoScrollAt(scroller, lastX, lastY);
				}

				// в каждом кадре: узлы под указателем сдвигают и колесо, и раскрытие, и новые данные
				updateDrop(lastX, lastY);

				frame = window.requestAnimationFrame(tick);
			};

			const createGhost = (x: number, y: number) => {
				const element = document.createElement('div');

				element.setAttribute('data-tree-ghost', '');
				element.setAttribute('aria-hidden', 'true');
				element.className = styles.ghost ?? '';
				element.textContent = optionsRef.current.getText(startRow.node);
				element.style.left = `${String(x)}px`;
				element.style.top = `${String(y)}px`;
				document.body.append(element);

				return element;
			};

			const activate = (x: number, y: number) => {
				active = true;
				previousCursor = document.body.style.cursor;
				cursorChanged = true;
				document.body.style.cursor = 'grabbing';
				ghost = createGhost(x, y);
				window.getSelection()?.removeAllRanges();
				optionsRef.current.onDraggingKeyChange(key);
				updateDrop(x, y);
				frame = window.requestAnimationFrame(tick);
			};

			document.addEventListener(
				'dragstart',
				(dragEvent) => {
					dragEvent.preventDefault();
				},
				{ signal }
			);

			if (pointerType === 'touch') {
				listenTouchHold({
					startX,
					startY,
					signal,
					isActive: () => active,
					onHold: () => {
						activate(lastX, lastY);
					},
					onCancel: stop
				});
			}

			document.addEventListener(
				'pointermove',
				(moveEvent) => {
					if (ended || moveEvent.pointerId !== pointerId) {
						return;
					}

					const x = moveEvent.clientX;
					const y = moveEvent.clientY;

					lastX = x;
					lastY = y;

					if (!active) {
						if (pointerType !== 'touch' && Math.hypot(x - startX, y - startY) >= threshold) {
							activate(x, y);
						}

						return;
					}

					if (ghost) {
						ghost.style.left = `${String(x)}px`;
						ghost.style.top = `${String(y)}px`;
					}

					updateDrop(x, y);
				},
				{ signal }
			);

			document.addEventListener(
				'pointerup',
				(upEvent) => {
					if (ended || upEvent.pointerId !== pointerId) {
						return;
					}

					const wasActive = active;

					if (wasActive) {
						// дерево могли прокрутить уже после последнего кадра
						updateDrop(lastX, lastY);
					}

					const drop = currentDrop;

					finish(true);

					if (!wasActive) {
						return;
					}

					suppressClick();

					if (!drop) {
						return;
					}

					// Пока указатель стоял, страница могла выключить дерево, сменить canDrop или data: проверяем заново
					const latest = optionsRef.current;
					const targetRow = latest.flat.rowByKey.get(drop.key);
					const draggedRow = latest.flat.rowByKey.get(key);

					if (!latest.enabled || !targetRow || !draggedRow || !isAllowed(draggedRow.node, targetRow, drop.position, latest)) {
						return;
					}

					latest.onDrop?.({
						node: draggedRow.node,
						target: targetRow.node,
						position: drop.position
					});
				},
				{ signal }
			);

			document.addEventListener(
				'pointercancel',
				(cancelEvent) => {
					if (ended || cancelEvent.pointerId !== pointerId) {
						return;
					}

					finish(true);
				},
				{ signal }
			);

			document.addEventListener(
				'keydown',
				(keyEvent) => {
					if (keyEvent.key !== 'Escape' || !active || ended) {
						return;
					}

					keyEvent.preventDefault();
					keyEvent.stopPropagation();
					finish(true);
				},
				{ capture: true, signal }
			);
		},
		[]
	);

	useEffect(() => {
		optionsRef.current = options;
	});

	useEffect(
		() => {
			if (!options.enabled) {
				cleanupRef.current?.();
			}
		},
		[options.enabled]
	);

	useEffect(
		() => () => {
			cleanupRef.current?.();
		},
		[]
	);

	return { dropTarget, onPointerDown: startDrag };
}
