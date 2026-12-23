/** Убирает тег, содержимое остаётся на месте. */
export const unwrap = (element: Element): void => {
	element.replaceWith(...element.childNodes);
};
