import { useLayoutEffect, useRef } from 'react';

/** Под слоем загрузки строки недоступны и теряют фокус. Когда загрузка кончилась, он возвращается, если его не забрал кто-то другой. */
export function useHeldFocus<T extends HTMLElement>(isHeld: boolean) {
	const bodyRef = useRef<T>(null);

	useLayoutEffect(
		() => {
			const { activeElement } = document;

			if (!isHeld || !(activeElement instanceof HTMLElement) || !bodyRef.current?.contains(activeElement)) {
				return;
			}

			return () => {
				if (document.activeElement === document.body) {
					activeElement.focus({ preventScroll: true });
				}
			};
		},
		[isHeld]
	);

	return bodyRef;
}
