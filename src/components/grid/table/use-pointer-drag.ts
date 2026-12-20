import { type PointerEvent, useLayoutEffect, useRef } from 'react';

export interface PointerDragHandlers {
	/** Указатель сдвинулся дальше порога. Первый вызов это начало перетаскивания. */
	onMove: (x: number, y: number) => void;
	/** Кнопку отпустили, и Esc до этого не нажимали. */
	onDrop: () => void;
	/** Перетаскивание закончилось чем угодно: отпустили, отменили, убрали грид. Вызывается один раз и только если onMove был. */
	onEnd: () => void;
}

/** Сдвиг, с которого нажатие считается перетаскиванием. */
const threshold = 5;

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
		// событие мог забрать край колонки: за него тянут ширину
		if (
			event.button !== 0
			|| event.pointerType === 'touch'
			|| event.defaultPrevented
			// элемент в недоступной части браузер сам не отключает
			|| event.currentTarget.closest('fieldset:disabled')
		) {
			return;
		}

		endRef.current?.();

		const { clientX: startX, clientY: startY } = event;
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
				window.setTimeout(() => {
					click.abort();
				});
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
				window.setTimeout(() => {
					click.abort();
				});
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

		endRef.current = cancel;

		// картинка в ячейке не должна утащить себя сама
		window.addEventListener('dragstart', blockDragStart, { signal });

		window.addEventListener(
			'pointermove',
			({ clientX, clientY, buttons }) => {
				// кнопку отпустили там, откуда событие не пришло, например в другом окне
				if (!buttons) {
					cancel();

					return;
				}

				if (isCancelled || isEnded || (!isMoved && Math.hypot(clientX - startX, clientY - startY) < threshold)) {
					return;
				}

				isMoved = true;
				document.getSelection()?.removeAllRanges();
				handlers.onMove(clientX, clientY);
			},
			{ signal }
		);

		window.addEventListener(
			'pointerup',
			() => {
				detach();

				if (isMoved && !isCancelled) {
					end();
					handlers.onDrop();
				}
			},
			{ signal }
		);

		window.addEventListener('pointercancel', cancel, { signal });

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
