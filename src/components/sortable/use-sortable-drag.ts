import { type PointerEvent as ReactPointerEvent, useEffect, useRef } from 'react';

import { autoScrollAt } from './auto-scroll';

export interface SortablePointerDragOptions {
	isHandle: boolean;
	itemElement: HTMLElement;
	rootElement: HTMLElement;
	ghostClassName: string;
	onActivate: (x: number, y: number) => void;
	onMove: (x: number, y: number) => void;
	onDrop: (x: number, y: number) => void;
	onCancel: () => void;
}

/** Сдвиг, с которого начинается перетаскивание. */
const threshold = 4;
/** Удержание пальцем без ручки. */
const holdDelay = 300;
/** Сдвиг пальца до удержания, который считается прокруткой. */
const touchSlop = 8;

const createGhost = (options: SortablePointerDragOptions, startX: number, startY: number, x: number, y: number) => {
	const rect = options.itemElement.getBoundingClientRect();
	const ghost = document.createElement('div');
	const clone = options.itemElement.cloneNode(true) as HTMLElement;

	ghost.setAttribute('data-sortable-ghost', '');
	ghost.setAttribute('aria-hidden', 'true');
	ghost.className = options.ghostClassName;
	const computed = getComputedStyle(options.itemElement);

	// копия живёт в body и без этого возьмёт шрифт страницы, а не места, где стоял элемент
	ghost.style.font = computed.font;
	ghost.style.color = computed.color;
	ghost.style.width = `${String(rect.width)}px`;
	ghost.style.left = `${String(rect.left)}px`;
	ghost.style.top = `${String(rect.top)}px`;
	ghost.style.translate = `${String(x - startX)}px ${String(y - startY)}px`;

	for (const attribute of ['data-sortable-item', 'data-key', 'data-dragging', 'data-disabled', 'tabindex', 'id']) {
		clone.removeAttribute(attribute);
	}

	for (const element of clone.querySelectorAll('[id]')) {
		element.removeAttribute('id');
	}

	ghost.append(clone);
	document.body.append(ghost);

	return ghost;
};

/** Перетаскивание указателем: порог, удержание пальцем, копия и автопрокрутка. */
export function useSortablePointerDrag() {
	const cleanupRef = useRef<(() => void) | null>(null);
	const suppressRef = useRef<AbortController | null>(null);

	useEffect(
		() => () => {
			cleanupRef.current?.();
			suppressRef.current?.abort();
		},
		[]
	);

	return (event: ReactPointerEvent<HTMLElement>, options: SortablePointerDragOptions) => {
		cleanupRef.current?.();

		const { pointerId, pointerType } = event;
		const startX = event.clientX;
		const startY = event.clientY;
		const abort = new AbortController();
		const { signal } = abort;
		let active = false;
		let ended = false;
		let ignored = false;
		let frame = 0;
		let holdTimer = 0;
		let lastX = startX;
		let lastY = startY;
		let ghost: HTMLDivElement | null = null;
		let previousCursor = '';
		let cursorChanged = false;

		const cleanup = () => {
			if (ended) {
				return;
			}

			ended = true;
			abort.abort();
			window.clearTimeout(holdTimer);
			window.cancelAnimationFrame(frame);
			ghost?.remove();
			ghost = null;

			if (cursorChanged) {
				document.body.style.cursor = previousCursor;
				cursorChanged = false;
			}

			if (cleanupRef.current === cleanup) {
				cleanupRef.current = null;
			}
		};

		const suppressClick = () => {
			suppressRef.current?.abort();
			const controller = new AbortController();

			suppressRef.current = controller;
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

		const tick = () => {
			if (!active || ended) {
				return;
			}

			const elementAtPoint = document.elementFromPoint(lastX, lastY);
			const listRoot = elementAtPoint?.closest<HTMLElement>('[role="list"]') ?? options.rootElement;

			if (autoScrollAt(listRoot, lastX, lastY)) {
				options.onMove(lastX, lastY);
			}

			frame = window.requestAnimationFrame(tick);
		};

		const activate = (x: number, y: number) => {
			active = true;
			previousCursor = document.body.style.cursor;
			cursorChanged = true;
			document.body.style.cursor = 'grabbing';
			ghost = createGhost(options, startX, startY, x, y);
			window.getSelection()?.removeAllRanges();
			options.onActivate(x, y);
			frame = window.requestAnimationFrame(tick);
		};

		cleanupRef.current = cleanup;

		document.addEventListener(
			'dragstart',
			(dragEvent) => {
				dragEvent.preventDefault();
			},
			{ signal }
		);

		if (pointerType === 'touch') {
			// слушатель ставится сразу: если ждать первого движения, браузер успеет начать прокрутку и отменит указатель
			document.addEventListener(
				'touchmove',
				(moveEvent) => {
					if (active) {
						moveEvent.preventDefault();
					}
				},
				{ passive: false, signal }
			);
		}

		if (pointerType === 'touch' && !options.isHandle) {
			holdTimer = window.setTimeout(
				() => {
					activate(lastX, lastY);
				},
				holdDelay
			);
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
					if (ignored) {
						return;
					}

					const distance = Math.hypot(x - startX, y - startY);

					if (pointerType === 'touch' && !options.isHandle) {
						if (distance > touchSlop) {
							ignored = true;
							window.clearTimeout(holdTimer);

							return;
						}

						return;
					}

					if (distance >= threshold) {
						activate(x, y);
					}

					return;
				}

				if (ghost) {
					ghost.style.translate = `${String(x - startX)}px ${String(y - startY)}px`;
				}

				options.onMove(x, y);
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

				cleanup();

				if (wasActive) {
					suppressClick();
					options.onDrop(upEvent.clientX, upEvent.clientY);
				}
			},
			{ signal }
		);

		document.addEventListener(
			'pointercancel',
			(cancelEvent) => {
				if (ended || cancelEvent.pointerId !== pointerId) {
					return;
				}

				const wasActive = active;

				cleanup();

				if (wasActive) {
					options.onCancel();
				}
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
				cleanup();
				options.onCancel();
			},
			{ capture: true, signal }
		);
	};
}
