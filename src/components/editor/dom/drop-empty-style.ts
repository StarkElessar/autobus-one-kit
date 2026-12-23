/** Атрибут `style`, в котором ничего не осталось. */
export const dropEmptyStyle = (element: HTMLElement): void => {
	// Chromium пишет атрибут с опозданием: без hasAttribute после удаления остался бы пустой style
	if (element.style.length === 0 && element.hasAttribute('style')) {
		element.removeAttribute('style');
	}
};
