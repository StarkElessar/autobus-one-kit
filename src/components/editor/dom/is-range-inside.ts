/** Выделение целиком внутри редактора. */
export const isRangeInside = (root: HTMLElement, range: Range): boolean => (
	root.contains(range.startContainer) && root.contains(range.endContainer)
);
