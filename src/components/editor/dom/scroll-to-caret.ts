/** Показывает курсор: после набора браузер прокручивает сам, после команды нет. */
export const scrollToCaret = (root: HTMLElement, range: Range): void => {
	const { startContainer, startOffset } = range;
	const beside = startContainer.childNodes[startOffset] ?? startContainer.childNodes[startOffset - 1] ?? startContainer;
	// в пустой строке у курсора нет размеров, берём соседний узел
	const caret = range.getClientRects()[0] ?? (beside instanceof Element ? beside.getBoundingClientRect() : null);

	if (!caret) {
		return;
	}

	const { top, bottom } = root.getBoundingClientRect();

	if (caret.bottom > bottom) {
		root.scrollTop += caret.bottom - bottom;
	}
	else if (caret.top < top) {
		root.scrollTop -= top - caret.top;
	}
};
