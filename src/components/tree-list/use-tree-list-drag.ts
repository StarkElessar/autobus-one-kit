import styles from './tree-list.module.scss';

import cn from 'classnames';
import {
	type PointerEvent as ReactPointerEvent,
	useCallback,
	useEffect,
	useRef,
	useState
} from 'react';

import type { GridSort } from '../grid/query/query';
import { getBodyBounds } from '../grid/table/body-view';
import type { GridColumn } from '../grid/table/column';
import type { GridFeature } from '../grid/table/feature';
import { listenTouchHold } from '../tree-view/listen-touch-hold';
import type { TreeDropPosition, TreeKey } from '../tree-view/tree-types';

import type { TreeLayout, TreeLayoutRow } from './build-tree-layout';
import type { TreeListDropEvent } from './tree-list-types';

export interface TreeListDragOptions<T> {
	enabled: boolean;
	rows: readonly T[];
	getRowKey: (row: T) => TreeKey;
	layout: TreeLayout<T>;
	sort?: GridSort | null | undefined;
	canDrop?: ((row: T, target: T, position: TreeDropPosition) => boolean) | undefined;
	onDrop?: ((event: TreeListDropEvent<T>) => void) | undefined;
	onExpand: (key: TreeKey) => void;
}

interface DropState {
	key: TreeKey;
	position: TreeDropPosition;
	allowed: boolean;
}

/** Сдвиг указателя, после которого строка начинает перетаскиваться. */
const threshold = 4;
/** Задержка над свёрнутой строкой, после которой она раскрывается. */
const expandDelay = 500;
/** Край видимой части тела, у которого начинается автопрокрутка. */
const scrollEdge = 30;
/** Больше этого за кадр строки не прокручиваются. */
const maxScroll = 16;

/** Перетаскивание строк дерева указателем: порог, призрак, позиции, автопрокрутка и раскрытие свёрнутых. */
export function useTreeListDrag<T>(options: TreeListDragOptions<T>): GridFeature<T> {
	const optionsRef = useRef(options);
	const cleanupRef = useRef<(() => void) | null>(null);
	const clickAbortRef = useRef<AbortController | null>(null);
	const [draggingKey, setDraggingKey] = useState<TreeKey | null>(null);
	const [drop, setDrop] = useState<DropState | null>(null);

	const startDrag = useCallback(
		(row: T, _column: GridColumn<T>, event: ReactPointerEvent<HTMLElement>) => {
			const currentOptions = optionsRef.current;

			if (
				!currentOptions.enabled
			|| event.button !== 0
			|| event.defaultPrevented
			|| event.currentTarget.closest('fieldset:disabled')
			) {
				return;
			}

			const target = event.target;

			if (!(target instanceof Element)) {
				return;
			}

			const rowElement = target.closest<HTMLTableRowElement>('tr[data-index]');
			const table = rowElement?.closest('table');
			const scroller = table?.parentElement;
			const gridRoot = table?.closest<HTMLElement>('[data-grid]');
			const key = currentOptions.getRowKey(row);
			const startNode = currentOptions.layout.byKey.get(key);

			if (!rowElement || !table || !scroller || !startNode) {
				return;
			}

			cleanupRef.current?.();

			const captureElement = event.currentTarget;
			const pointerId = event.pointerId;
			const pointerType = event.pointerType;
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
			let currentDrop: DropState | null = null;
			/** С какими настройками проверено `currentDrop`: с теми же `canDrop` второй раз не спрашивают. */
			let checkedOptions: TreeListDragOptions<T> | null = null;
			let lastX = startX;
			let lastY = startY;

			const clearExpandTimer = () => {
				if (expandTimer) {
					window.clearTimeout(expandTimer);
					expandTimer = 0;
				}

				expandKey = null;
			};

			const suppressClick = (untilRelease: boolean) => {
				clickAbortRef.current?.abort();
				const click = new AbortController();

				clickAbortRef.current = click;
				const release = () => {
					window.setTimeout(() => {
						click.abort();
					});
				};

				window.addEventListener(
					'click',
					(clickEvent) => {
						clickEvent.preventDefault();
						clickEvent.stopPropagation();
						click.abort();
					},
					{ capture: true, signal: click.signal }
				);

				if (untilRelease) {
					window.addEventListener('pointerup', release, { once: true, signal: click.signal });
					window.addEventListener('pointercancel', release, { once: true, signal: click.signal });
				}
				else {
					window.setTimeout(() => {
						click.abort();
					});
				}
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

				gridRoot?.removeAttribute('data-dragging');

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
					setDraggingKey(null);
					setDrop(null);
				}
			};

			const stop = () => {
				finish(true);
			};

			cleanupRef.current = stop;

			const isForbidden = (targetNode: TreeLayoutRow<T>, latest: TreeListDragOptions<T>) => {
				if (targetNode.key === key) {
					return true;
				}

				let parent = latest.layout.parentByKey.get(targetNode.key);

				while (parent !== null && parent !== undefined) {
					if (parent === key) {
						return true;
					}

					parent = latest.layout.parentByKey.get(parent) ?? null;
				}

				return false;
			};

			const updateDrop = (x: number, y: number) => {
				const latest = optionsRef.current;
				const element = document.elementFromPoint(x, y);
				const targetRowElement = element?.closest<HTMLTableRowElement>('tr[data-index]');

				if (!targetRowElement || targetRowElement.closest('table') !== table) {
					if (currentDrop !== null) {
						currentDrop = null;
						setDrop(null);
					}

					clearExpandTimer();

					return;
				}

				const keyText = targetRowElement.dataset.treeKey;
				const targetNode = keyText === undefined ? undefined : latest.layout.byTextKey.get(keyText);

				if (!targetNode) {
					if (currentDrop !== null) {
						currentDrop = null;
						setDrop(null);
					}

					clearExpandTimer();

					return;
				}

				const rect = targetRowElement.getBoundingClientRect();
				const ratio = rect.height > 0 ? (y - rect.top) / rect.height : 0.5;
				const position: TreeDropPosition = latest.sort
					? 'inside'
					: ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside';
				const isSamePlace = currentDrop?.key === targetNode.key && currentDrop.position === position;

				if (isSamePlace && checkedOptions === latest) {
					return;
				}

				checkedOptions = latest;
				const draggedRow = latest.layout.byKey.get(key)?.row;
				const isOwn = isForbidden(targetNode, latest);
				const allowed = draggedRow !== undefined
				&& !isOwn
				&& (latest.canDrop ? latest.canDrop(draggedRow, targetNode.row, position) : true);

				if (!isSamePlace || currentDrop?.allowed !== allowed) {
					currentDrop = { key: targetNode.key, position, allowed };
					setDrop(currentDrop);
				}

				// раскрывается и та строка, куда класть нельзя: разрешённое место может быть внутри
				if (!isOwn && targetNode.hasChildren && !targetNode.expanded) {
					if (expandKey !== targetNode.key) {
						clearExpandTimer();
						expandKey = targetNode.key;
						expandTimer = window.setTimeout(
							() => {
								expandTimer = 0;

								if (ended) {
									return;
								}

								const latestNow = optionsRef.current;
								const expandNode = latestNow.layout.byKey.get(targetNode.key);

								if (expandNode && expandNode.hasChildren && !expandNode.expanded) {
									latestNow.onExpand(expandNode.key);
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

			const scrollBody = (x: number, y: number) => {
				const rect = scroller.getBoundingClientRect();

				if (x < rect.left || x > rect.right) {
					return;
				}

				const { top, bottom } = getBodyBounds(table, scroller);
				const fromTop = y - top;
				const fromBottom = bottom - y;
				let step = 0;

				if (fromTop < scrollEdge && fromTop <= fromBottom) {
					step = -maxScroll * Math.min(1, Math.max(0, 1 - fromTop / scrollEdge));
				}
				else if (fromBottom < scrollEdge) {
					step = maxScroll * Math.min(1, Math.max(0, 1 - fromBottom / scrollEdge));
				}

				if (step) {
					scroller.scrollTop += step;
				}
			};

			const tick = () => {
				if (ended || !active) {
					return;
				}

				scrollBody(lastX, lastY);
				// в каждом кадре: строки под указателем сдвигают и колесо, и раскрытие, и новые данные
				updateDrop(lastX, lastY);

				frame = window.requestAnimationFrame(tick);
			};

			const activate = (x: number, y: number) => {
				active = true;

				try {
					// не при нажатии: с захватом браузер отдал бы обычный клик всей таблице, а не ячейке
					captureElement.setPointerCapture(pointerId);
				}
				catch {
				// у синтетического события указатель не активен: слушателей на окне достаточно
				}

				previousCursor = document.body.style.cursor;
				cursorChanged = true;
				document.body.style.cursor = 'grabbing';
				const element = document.createElement('div');

				element.setAttribute('data-tree-ghost', '');
				element.setAttribute('aria-hidden', 'true');
				element.className = styles.ghost ?? '';
				element.style.pointerEvents = 'none';
				element.style.left = `${String(x)}px`;
				element.style.top = `${String(y)}px`;
				const text = rowElement.querySelector<HTMLElement>('[data-tree-value]')?.textContent;

				element.textContent = text ?? String(key);
				document.body.append(element);
				ghost = element;
				window.getSelection()?.removeAllRanges();
				gridRoot?.setAttribute('data-dragging', '');
				setDraggingKey(key);
				updateDrop(x, y);
				frame = window.requestAnimationFrame(tick);
			};

			window.addEventListener(
				'dragstart',
				(dragEvent) => {
					dragEvent.preventDefault();
				},
				{ signal }
			);

			window.addEventListener(
				'selectstart',
				(selectEvent) => {
					selectEvent.preventDefault();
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

			window.addEventListener(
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

			window.addEventListener(
				'pointerup',
				(upEvent) => {
					if (ended || upEvent.pointerId !== pointerId) {
						return;
					}

					const wasActive = active;

					if (wasActive) {
						// таблицу могли прокрутить уже после последнего кадра
						updateDrop(lastX, lastY);
					}

					const dropNow = currentDrop;

					finish(true);

					if (!wasActive) {
						return;
					}

					suppressClick(false);

					if (!dropNow) {
						return;
					}

					const latest = optionsRef.current;

					if (!latest.enabled) {
						return;
					}

					const draggedRow = latest.rows.find((item) => latest.getRowKey(item) === key);
					const targetNode = latest.layout.byKey.get(dropNow.key);

					if (!draggedRow || !targetNode) {
						return;
					}

					const position = latest.sort ? 'inside' : dropNow.position;
					const allowed = !isForbidden(targetNode, latest)
					&& (latest.canDrop ? latest.canDrop(draggedRow, targetNode.row, position) : true);

					if (!allowed) {
						return;
					}

					latest.onDrop?.({ row: draggedRow, target: targetNode.row, position });
				},
				{ signal }
			);

			window.addEventListener(
				'pointercancel',
				(cancelEvent) => {
					if (ended || cancelEvent.pointerId !== pointerId) {
						return;
					}

					finish(true);
				},
				{ signal }
			);

			window.addEventListener(
				'keydown',
				(keyEvent) => {
					if (keyEvent.key !== 'Escape' || !active || ended) {
						return;
					}

					keyEvent.preventDefault();
					keyEvent.stopPropagation();
					suppressClick(true);
					finish(true);
				},
				{ capture: true, signal }
			);
		},
		[]
	);

	const { getRowKey, enabled } = options;
	const feature: GridFeature<T> = {
		getRowAttributes: useCallback(
			(row: T) => {
				if (!enabled) {
					return undefined;
				}

				if (!drop || getRowKey(row) !== drop.key) {
					return { className: styles.draggableRow };
				}

				return {
					'className': cn(styles.draggableRow, styles.dropRow),
					'data-drop-position': drop.position,
					'data-drop-denied': drop.allowed ? undefined : true
				};
			},
			[enabled, drop, getRowKey]
		),
		// палец ведёт ту строку, на которую нажал: без неё в разметке браузер снова начнёт прокручивать страницу
		keepRow: draggingKey ?? undefined,
		onRowPointerDown: startDrag
	};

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
			clickAbortRef.current?.abort();
		},
		[]
	);

	return feature;
}
