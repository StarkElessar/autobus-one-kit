/** Касание, каким его видит страница. Фокус по нажатию ставит сам браузер, если его не остановили, здесь это делаем мы. */
export const touch = (element: Element, pointerType = 'touch'): void => {
	const init = { bubbles: true, cancelable: true, button: 0, detail: 1, pointerType };

	for (const type of ['pointerover', 'pointermove', 'pointerdown', 'pointerup']) {
		element.dispatchEvent(new PointerEvent(type, init));
	}

	if (element.dispatchEvent(new MouseEvent('mousedown', init))) {
		const target = element.closest<HTMLElement>('button, a, input, [tabindex], [contenteditable]');

		if (target) {
			target.focus();
		}
		else {
			(document.activeElement as HTMLElement | null)?.blur();
		}
	}

	element.dispatchEvent(new MouseEvent('mouseup', init));
	element.dispatchEvent(new PointerEvent('click', init));
};
