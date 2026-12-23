/** Выделяет эти узлы и сшивает разрезанный текст: живой Range при этом не сбивается. */
export const selectTexts = (root: HTMLElement, range: Range, texts: readonly Text[]): void => {
	const first = texts[0];
	const last = texts[texts.length - 1];

	if (first && last) {
		range.setStart(first, 0);
		range.setEnd(last, last.length);
	}

	root.normalize();
};
