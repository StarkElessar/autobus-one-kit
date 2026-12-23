import { isBlock } from './is-block';

/** Копия выделенного вместе с оформлением: у куска внутри `<strong>` он остаётся. */
export const copySelection = (root: HTMLElement, range: Range): DocumentFragment => {
	const fragment = range.cloneContents();

	for (let node: Node | null = range.commonAncestorContainer; node && node !== root && !isBlock(node); node = node.parentNode) {
		if (node instanceof HTMLElement) {
			const shell = node.cloneNode(false) as HTMLElement;
			shell.removeAttribute('id');
			shell.append(fragment);
			fragment.append(shell);
		}
	}

	return fragment;
};
