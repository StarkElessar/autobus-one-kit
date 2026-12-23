/** Делит top в этой точке. Правая часть встаёт следом и возвращается, `id` остаётся у левой. */
export const splitAt = (top: HTMLElement, container: Node, offset: number): HTMLElement => {
	const rest = document.createRange();
	rest.setStart(container, offset);
	rest.setEndAfter(top);

	const right = rest.extractContents().firstElementChild as HTMLElement;
	right.removeAttribute('id');
	top.after(right);

	return right;
};
