import { type PointerEvent, useLayoutEffect, useRef } from 'react';

import { listenTouchHold } from '#internal/listen-touch-hold';

export interface PointerDragHandlers {
	/** Тащить можно и пальцем: его удерживают на месте 0,3 с. Элементу нужен `ref={waitForTouchMove}`. */
	canHold?: boolean;
	/** Указатель сдвинулся дальше порога или палец удержали. Первый вызов это начало перетаскивания. */
	onMove: (x: number, y: number) => void;
	/** Кнопку отпустили, и Esc до этого не нажимали. */
	onDrop: () => void;
	/** Перетаскивание закончилось чем угодно: отпустили, отменили, убрали грид. Вызывается один раз и только если onMove был. */
	onEnd: () => void;
}

/** Сдвиг, с которого нажатие считается перетаскиванием. */
const threshold = 5;
/** После касания браузер шлёт клик отдельно, Safari иногда почти через 0,4 с. */
const touchClickDelay = 400;

const blockDragStart = (event: Event) => {
	event.preventDefault();
};

/** Общая часть перетаскивания указателем: порог, отмена и подавление клика после него. */
export function usePointerDrag() {
	const endRef = useRef<(() => void) | null>(null);
	const clickAbortRef = useRef<AbortController>(null);

	useLayoutEffect(
		() => () => {
			endRef.current?.();
			clickAbortRef.current?.abort();
		},
		[]
	);

	return (event: PointerEvent, handlers: PointerDragHandlers) => {
		const { clientX: startX, clientY: startY, pointerId } = event;
		const isTouch = event.pointerType === 'touch';

		// событие мог забрать край колонки: за него тянут ширину
		if (
			event.button !== 0
			// второй палец начатый перенос не обрывает
			|| (isTouch && !(handlers.canHold && event.isPrimary))
			|| event.defaultPrevented
			// элемент в недоступной части браузер сам не отключает
			|| event.currentTarget.closest('fieldset:disabled')
		) {
			return;
		}

		endRef.current?.();

		const abort = new AbortController();
		const { signal } = abort;
		let isMoved = false;
		let isCancelled = false;
		let isEnded = false;

		const suppressClick = (untilRelease: boolean) => {
			clickAbortRef.current?.abort();
			const click = new AbortController();
			clickAbortRef.current = click;
			const release = () => {
				window.setTimeout(
					() => {
						click.abort();
					},
					isTouch ? touchClickDelay : 0
				);
			};

			// отпустили там же, где нажали: это не клик, сортировка или выбор не должны меняться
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
				// кнопка ещё нажата: клик будет только после её отпускания
				window.addEventListener('pointerup', release, { once: true, signal: click.signal });
				window.addEventListener('pointercancel', release, { once: true, signal: click.signal });
			}
			else {
				release();
			}

			if (isTouch) {
				// новое касание: клик после него уже настоящий
				window.addEventListener(
					'pointerdown',
					() => {
						click.abort();
					},
					{ capture: true, signal: click.signal }
				);
			}
		};

		const end = (untilRelease = false) => {
			if (!isMoved || isEnded) {
				return;
			}

			isEnded = true;
			suppressClick(untilRelease);
			handlers.onEnd();
		};

		const detach = () => {
			abort.abort();

			if (endRef.current === cancel) {
				endRef.current = null;
			}
		};

		const cancel = () => {
			detach();
			end();
		};

		const move = (x: number, y: number) => {
			isMoved = true;
			document.getSelection()?.removeAllRanges();
			handlers.onMove(x, y);
		};

		endRef.current = cancel;

		if (isTouch) {
			listenTouchHold({
				startX,
				startY,
				signal,
				isActive: () => isMoved,
				onHold: () => {
					move(startX, startY);
				},
				onCancel: cancel
			});
		}

		// картинка в ячейке не должна утащить себя сама
		window.addEventListener('dragstart', blockDragStart, { signal });

		window.addEventListener(
			'pointermove',
			({ clientX, clientY, buttons, pointerId: movedId }) => {
				if (movedId !== pointerId) {
					return;
				}

				// кнопку отпустили там, откуда событие не пришло, например в другом окне
				if (!buttons) {
					cancel();

					return;
				}

				const isStarted = isMoved || (!isTouch && Math.hypot(clientX - startX, clientY - startY) >= threshold);

				if (isStarted && !isCancelled && !isEnded) {
					move(clientX, clientY);
				}
			},
			{ signal }
		);

		window.addEventListener(
			'pointerup',
			(upEvent) => {
				if (upEvent.pointerId !== pointerId) {
					return;
				}

				detach();

				if (isMoved && !isCancelled) {
					end();
					handlers.onDrop();
				}
			},
			{ signal }
		);

		window.addEventListener(
			'pointercancel',
			(cancelEvent) => {
				if (cancelEvent.pointerId === pointerId) {
					cancel();
				}
			},
			{ signal }
		);

		window.addEventListener(
			'keydown',
			(keyEvent) => {
				if (keyEvent.key === 'Escape' && isMoved && !isCancelled) {
					// окно, в котором лежит грид, остаётся открытым
					keyEvent.preventDefault();
					keyEvent.stopPropagation();
					// кнопка ещё нажата: клик, который будет после неё, тоже не клик
					isCancelled = true;
					detach();
					end(true);
				}
			},
			{ signal, capture: true }
		);
	};
}
