import { type PointerEvent as ReactPointerEvent, useEffect, useRef } from 'react';

import { autoScrollAt, type AutoScrollOptions } from './auto-scroll';

export interface HoldDragOptions {
	/** Палец начинает сразу, без удержания: у ручки своя `touch-action: none`. */
	isHandle: boolean;
	/** Что прокручивать у края. `null`: ничего. */
	getScroller: (x: number, y: number) => HTMLElement | null;
	/** Куда прокручивать и что закреплено у краёв. */
	getScrollOptions?: (() => AutoScrollOptions) | undefined;
	/** @default 'grabbing' */
	cursor?: string | undefined;
	/** Перетаскивание началось. */
	onActivate: (x: number, y: number) => void;
	/** Указатель сдвинулся или под ним прокрутилось содержимое. */
	onMove: (x: number, y: number) => void;
	onDrop: (x: number, y: number) => void;
	/** Esc, касание отобрал браузер или перетаскивание прервали. */
	onCancel: () => void;
}

/** Сдвиг, с которого начинается перетаскивание. */
const threshold = 4;
/** Удержание пальцем без ручки. */
const holdDelay = 300;
/** Сдвиг пальца до удержания, который считается прокруткой. */
const touchSlop = 8;

/** Перетаскивание указателем: порог, удержание пальцем, отмена и автопрокрутка. */
export function useHoldDrag() {
	const currentRef = useRef<{ cleanup: () => void; cancel: () => void } | null>(null);
	const suppressRef = useRef<AbortController | null>(null);

	useEffect(
		() => () => {
			currentRef.current?.cleanup();
			suppressRef.current?.abort();
		},
		[]
	);

	return (event: ReactPointerEvent<HTMLElement>, options: HoldDragOptions) => {
		// отпускание прошлого раза до страницы не дошло
		currentRef.current?.cancel();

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

			if (cursorChanged) {
				document.body.style.cursor = previousCursor;
				cursorChanged = false;
			}

			if (currentRef.current?.cleanup === cleanup) {
				currentRef.current = null;
			}
		};

		const cancel = () => {
			const wasActive = active;

			cleanup();

			if (wasActive) {
				options.onCancel();
			}
		};

		/** `untilRelease`: кнопка ещё нажата, клик будет только после её отпускания. */
		const suppressClick = (untilRelease = false) => {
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
			const release = () => {
				window.setTimeout(() => {
					controller.abort();
				});
			};

			if (untilRelease) {
				window.addEventListener('pointerup', release, { once: true, signal: controller.signal });
				window.addEventListener('pointercancel', release, { once: true, signal: controller.signal });
			}
			else {
				release();
			}
		};

		const tick = () => {
			if (!active || ended) {
				return;
			}

			const scroller = options.getScroller(lastX, lastY);

			if (scroller && autoScrollAt(scroller, lastX, lastY, options.getScrollOptions?.())) {
				options.onMove(lastX, lastY);
			}

			frame = window.requestAnimationFrame(tick);
		};

		const activate = (x: number, y: number) => {
			active = true;
			previousCursor = document.body.style.cursor;
			cursorChanged = true;
			document.body.style.cursor = options.cursor ?? 'grabbing';
			window.getSelection()?.removeAllRanges();
			options.onActivate(x, y);
			frame = window.requestAnimationFrame(tick);
		};

		currentRef.current = { cleanup, cancel };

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

		document.addEventListener(
			'contextmenu',
			(menuEvent) => {
				if (active) {
					// Android после долгого удержания открывает меню и отбирает касание
					menuEvent.preventDefault();
				}
				else if (pointerType !== 'touch') {
					// Ctrl+клик на Mac: отпускание кнопки заберёт меню
					cleanup();
				}
			},
			{ signal }
		);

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
				if (!ended && cancelEvent.pointerId === pointerId) {
					cancel();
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
				suppressClick(true);
				options.onCancel();
			},
			{ capture: true, signal }
		);
	};
}
