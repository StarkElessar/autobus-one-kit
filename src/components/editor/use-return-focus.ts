import { type RefObject, useLayoutEffect, useRef } from 'react';

/** Возвращает курсор в текст, когда закрылось окно или палитра. Если человек уже ушёл в другое поле, не мешает. */
export function useReturnFocus(frameRef: RefObject<HTMLElement | null>, isOpen: boolean, focus: () => void): void {
	const wasOpenRef = useRef(isOpen);

	useLayoutEffect(
		() => {
			const { activeElement } = document;

			if (wasOpenRef.current && !isOpen && (activeElement === document.body || frameRef.current?.contains(activeElement))) {
				focus();
			}

			wasOpenRef.current = isOpen;
		}
	);
}
