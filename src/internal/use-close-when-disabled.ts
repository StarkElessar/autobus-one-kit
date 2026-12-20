import { type RefObject, useEffect, useRef } from 'react';

/**
 * Поле стало недоступным: открытый список закрывается. Иначе он открылся бы сам, когда поле снова доступно.
 * Следит за атрибутом: `fieldset` блокирует поле и без его перерисовки.
 */
export function useCloseWhenDisabled(controlRef: RefObject<HTMLElement | null>, isOpen: boolean, close: () => void) {
	const closeRef = useRef(close);

	useEffect(() => {
		closeRef.current = close;
	});

	useEffect(
		() => {
			if (!isOpen) {
				return;
			}

			const observer = new MutationObserver(() => {
				if (controlRef.current?.matches(':disabled')) {
					closeRef.current();
				}
			});

			observer.observe(document, { subtree: true, attributeFilter: ['disabled'] });

			return () => {
				observer.disconnect();
			};
		},
		[controlRef, isOpen]
	);
}
