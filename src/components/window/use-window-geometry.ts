import { type CSSProperties, type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react';

import { keepReachable, type Point, type Rect, resizeWindow, type Size, type WindowEdge } from './window-geometry';

/** Что сейчас тянут: край или шапку. */
interface Drag {
	edge: WindowEdge | null;
	from: Point;
	start: Rect;
}

const getScreen = (): Size => ({
	width: document.documentElement.clientWidth,
	height: document.documentElement.clientHeight
});

const getRect = (element: Element): Rect => {
	const { x, y, width, height } = element.getBoundingClientRect();

	return { x, y, width, height };
};

/** Высота, при которой шапка, кнопки и немного содержимого видны без прокрутки всего окна. */
const getMinHeight = (dialog: HTMLDialogElement, width: number) => {
	const { style, offsetHeight, clientHeight } = dialog;
	const previous = { width: style.width, height: style.height, overflow: style.overflow };

	// своя полоса прокрутки сузила бы окно, и кнопки заняли бы лишний ряд
	Object.assign(style, { width: `${String(width)}px`, height: '0', overflow: 'hidden' });

	const height = dialog.scrollHeight + offsetHeight - clientHeight;

	Object.assign(style, previous);

	return height;
};

/** Место и размер окна. Пока его не трогали, место задаёт CSS: по центру. */
export function useWindowGeometry(ref: RefObject<HTMLDialogElement | null>) {
	const dragRef = useRef<Drag | null>(null);
	const [position, setPosition] = useState<Point | null>(null);
	const [size, setSize] = useState<Size | null>(null);
	const [isMaximized, setIsMaximized] = useState(false);
	const [isDragging, setIsDragging] = useState(false);

	const stop = () => {
		dragRef.current = null;
		setIsDragging(false);
	};

	const style: CSSProperties = {
		...position && { margin: 0, left: position.x, top: position.y },
		...size
	};

	useEffect(
		() => {
			const handleResize = () => {
				const dialog = ref.current;

				if (dialog) {
					setPosition((previous) => previous && keepReachable(previous, getRect(dialog), getScreen()));
				}
			};

			window.addEventListener('resize', handleResize);

			return () => {
				window.removeEventListener('resize', handleResize);
			};
		},
		[ref]
	);

	return {
		isMaximized,
		isDragging,
		toggleMaximized: () => {
			setIsMaximized(!isMaximized);
		},
		/** Обработчики для шапки (`null`) или для края. */
		getDragProps: (edge: WindowEdge | null) => ({
			onPointerDown: (event: PointerEvent<HTMLElement>) => {
				const dialog = ref.current;

				if (!dialog || isMaximized || event.button !== 0 || !event.isPrimary || (event.target as Element).closest('button')) {
					return;
				}

				event.currentTarget.setPointerCapture(event.pointerId);
				dragRef.current = { edge, from: { x: event.clientX, y: event.clientY }, start: getRect(dialog) };
				setIsDragging(true);
			},
			onPointerMove: ({ clientX, clientY, isPrimary }: PointerEvent) => {
				const drag = dragRef.current;
				const dialog = ref.current;

				if (!drag || !dialog || !isPrimary) {
					return;
				}

				const { start, from } = drag;
				const delta = { x: clientX - from.x, y: clientY - from.y };

				if (drag.edge) {
					const { x, y, width, height } = resizeWindow(
						start,
						drag.edge,
						delta,
						getScreen(),
						(newWidth) => getMinHeight(dialog, newWidth)
					);

					setPosition(keepReachable({ x, y }, { width, height }, getScreen()));
					setSize({ width, height });
				}
				else {
					setPosition(keepReachable({ x: start.x + delta.x, y: start.y + delta.y }, start, getScreen()));
				}
			},
			// срабатывает и после отпускания, и когда касание прервала система
			onLostPointerCapture: stop
		}),
		style
	};
}
