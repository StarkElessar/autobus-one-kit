import { type PointerEvent as ReactPointerEvent, useEffect, useRef } from 'react';

import { type HoldDragOptions, useHoldDrag } from '#internal/use-hold-drag';

export interface SortablePointerDragOptions extends Pick<HoldDragOptions, 'isHandle' | 'onActivate' | 'onMove' | 'onDrop' | 'onCancel'> {
	itemElement: HTMLElement;
	rootElement: HTMLElement;
	ghostClassName: string;
}

const createGhost = (itemElement: HTMLElement, className: string) => {
	const rect = itemElement.getBoundingClientRect();
	const ghost = document.createElement('div');
	const clone = itemElement.cloneNode(true) as HTMLElement;

	ghost.setAttribute('data-sortable-ghost', '');
	ghost.setAttribute('aria-hidden', 'true');
	ghost.className = className;
	const computed = getComputedStyle(itemElement);

	// копия живёт в body и без этого возьмёт шрифт страницы, а не места, где стоял элемент
	ghost.style.font = computed.font;
	ghost.style.color = computed.color;
	ghost.style.width = `${String(rect.width)}px`;
	ghost.style.left = `${String(rect.left)}px`;
	ghost.style.top = `${String(rect.top)}px`;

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

/** Перетаскивание элемента списка: под указателем едет его копия. */
export function useSortablePointerDrag() {
	const startDrag = useHoldDrag();
	const ghostRef = useRef<HTMLDivElement | null>(null);

	const removeGhost = () => {
		ghostRef.current?.remove();
		ghostRef.current = null;
	};

	useEffect(() => removeGhost, []);

	return (
		event: ReactPointerEvent<HTMLElement>,
		{ itemElement, rootElement, ghostClassName, ...options }: SortablePointerDragOptions
	) => {
		const { clientX: startX, clientY: startY } = event;

		const moveGhost = (x: number, y: number) => {
			if (ghostRef.current) {
				ghostRef.current.style.translate = `${String(x - startX)}px ${String(y - startY)}px`;
			}
		};

		removeGhost();
		startDrag(event, {
			isHandle: options.isHandle,
			getScroller: (x, y) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[role="list"]') ?? rootElement,
			onActivate: (x, y) => {
				ghostRef.current = createGhost(itemElement, ghostClassName);
				moveGhost(x, y);
				options.onActivate(x, y);
			},
			onMove: (x, y) => {
				moveGhost(x, y);
				options.onMove(x, y);
			},
			onDrop: (x, y) => {
				removeGhost();
				options.onDrop(x, y);
			},
			onCancel: () => {
				removeGhost();
				options.onCancel();
			}
		});
	};
}
