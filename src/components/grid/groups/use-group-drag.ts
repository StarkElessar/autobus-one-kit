import { type PointerEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react';

export interface GroupDrag {
	columnId: string;
	title: ReactNode;
	/** Где нажали: отсюда копия под курсором начинает путь. */
	x: number;
	y: number;
	/** Между какими группами встанет колонка. `null`: указатель не над полосой. */
	index: number | null;
}

/** Сдвиг, с которого нажатие считается перетаскиванием. */
const threshold = 5;

/** Место в полосе под указателем: группы могут занимать несколько строк. */
const findIndex = (bar: HTMLElement, x: number, y: number) => {
	const { left, right, top, bottom } = bar.getBoundingClientRect();

	if (x < left || x > right || y < top || y > bottom) {
		return null;
	}

	return [...bar.querySelectorAll('[data-group]')].filter((chip) => {
		const rect = chip.getBoundingClientRect();

		return y > rect.bottom || (y >= rect.top && x > rect.left + rect.width / 2);
	}).length;
};

/** Перетаскивание названия колонки на полосу группировки и групп внутри неё. Палец прокручивает грид, у него есть меню колонки. */
export function useGroupDrag(onDrop: (columnId: string, index: number) => void) {
	const barRef = useRef<HTMLDivElement>(null);
	const ghostRef = useRef<HTMLDivElement>(null);
	const abortRef = useRef<AbortController>(null);
	const onDropRef = useRef(onDrop);
	const [drag, setDrag] = useState<GroupDrag | null>(null);

	// страница могла перерисоваться, пока колонку тащили
	useLayoutEffect(
		() => {
			onDropRef.current = onDrop;
		},
		[onDrop]
	);

	useLayoutEffect(
		() => () => {
			abortRef.current?.abort();
		},
		[]
	);

	return {
		barRef,
		ghostRef,
		drag,
		start: (event: PointerEvent, columnId: string, title: ReactNode) => {
			// событие мог забрать край колонки: за него тянут ширину
			if (
				event.button !== 0
				|| event.pointerType === 'touch'
				|| event.defaultPrevented
				|| !barRef.current
				// ячейка шапки не контрол, браузер её сам не отключает
				|| barRef.current.closest('fieldset:disabled')
			) {
				return;
			}

			const { clientX: startX, clientY: startY } = event;
			const abort = new AbortController();
			const { signal } = abort;
			let index: number | null = null;
			let isMoved = false;
			let isCancelled = false;

			const finish = () => {
				abort.abort();
				setDrag(null);

				if (isMoved) {
					const click = new AbortController();

					// отпустили там же, где нажали: это не клик, сортировка меняться не должна
					window.addEventListener(
						'click',
						(clickEvent) => {
							clickEvent.preventDefault();
							clickEvent.stopPropagation();
						},
						{ capture: true, signal: click.signal }
					);
					window.setTimeout(() => {
						click.abort();
					});
				}
			};

			abortRef.current?.abort();
			abortRef.current = abort;

			window.addEventListener(
				'pointermove',
				({ clientX, clientY, buttons }) => {
					// кнопку отпустили там, откуда событие не пришло, например в другом окне
					if (!buttons) {
						finish();

						return;
					}

					if (isCancelled || (!isMoved && Math.hypot(clientX - startX, clientY - startY) < threshold)) {
						return;
					}

					const nextIndex = barRef.current && findIndex(barRef.current, clientX, clientY);

					if (!isMoved || nextIndex !== index) {
						index = nextIndex;
						setDrag({ columnId, title, x: startX, y: startY, index });
					}

					isMoved = true;
					document.getSelection()?.removeAllRanges();
					ghostRef.current?.style.setProperty('translate', `${String(clientX - startX)}px ${String(clientY - startY)}px`);
				},
				{ signal }
			);

			window.addEventListener(
				'pointerup',
				() => {
					finish();

					if (index !== null) {
						onDropRef.current(columnId, index);
					}
				},
				{ signal }
			);

			window.addEventListener('pointercancel', finish, { signal });

			window.addEventListener(
				'keydown',
				(keyEvent) => {
					if (keyEvent.key === 'Escape' && isMoved && !isCancelled) {
						// окно, в котором лежит грид, остаётся открытым
						keyEvent.preventDefault();
						keyEvent.stopPropagation();
						// кнопка ещё нажата: клик, который будет после неё, тоже не клик
						isCancelled = true;
						index = null;
						setDrag(null);
					}
				},
				{ signal, capture: true }
			);
		}
	};
}
