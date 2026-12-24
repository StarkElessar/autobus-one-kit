import { type PointerEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import { usePointerDrag } from '../table/use-pointer-drag';

export interface GroupDrag {
	columnId: string;
	title: ReactNode;
	/** Где нажали: отсюда копия под курсором начинает путь. */
	x: number;
	y: number;
	/** Между какими группами встанет колонка. `null`: указатель не над полосой. */
	index: number | null;
}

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

/** Перетаскивание названия колонки на полосу группировки и групп внутри неё. Пальцем колонку берут удержанием. */
export function useGroupDrag(onDrop: (columnId: string, index: number) => void) {
	const barRef = useRef<HTMLDivElement>(null);
	const ghostRef = useRef<HTMLDivElement>(null);
	const onDropRef = useRef(onDrop);
	const [drag, setDrag] = useState<GroupDrag | null>(null);
	const startDrag = usePointerDrag();

	// страница могла перерисоваться, пока колонку тащили
	useLayoutEffect(
		() => {
			onDropRef.current = onDrop;
		},
		[onDrop]
	);

	return {
		barRef,
		ghostRef,
		drag,
		start: (event: PointerEvent, columnId: string, title: ReactNode) => {
			const { clientX: startX, clientY: startY } = event;
			let index: number | null = null;
			let started = false;

			startDrag(event, {
				canHold: true,
				onMove: (x, y) => {
					const nextIndex = barRef.current && findIndex(barRef.current, x, y);

					if (!started || nextIndex !== index) {
						index = nextIndex;
						setDrag({ columnId, title, x: startX, y: startY, index });
					}

					started = true;
					ghostRef.current?.style.setProperty('translate', `${String(x - startX)}px ${String(y - startY)}px`);
				},
				onDrop: () => {
					if (index !== null) {
						onDropRef.current(columnId, index);
					}
				},
				onEnd: () => {
					setDrag(null);
				}
			});
		}
	};
}
