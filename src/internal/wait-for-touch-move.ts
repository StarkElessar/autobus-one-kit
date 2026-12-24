const ignore = () => undefined;

/**
 * Ref для элемента, который тащат пальцем. Safari решает, ждать ли страницу, в момент касания:
 * слушатель, добавленный позже, прокрутку уже не отменит. Поэтому пустой слушатель стоит на элементе заранее.
 */
export const waitForTouchMove = (element: HTMLElement | null) => {
	element?.addEventListener('touchmove', ignore, { passive: false });

	return () => {
		element?.removeEventListener('touchmove', ignore);
	};
};
