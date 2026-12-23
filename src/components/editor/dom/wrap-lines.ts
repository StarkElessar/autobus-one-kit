import { hasContent } from './has-content';
import { isBlock } from './is-block';

/** Строчное содержимое между блоками собирает в абзацы. */
export const wrapLines = (container: HTMLElement | DocumentFragment): void => {
	let paragraph: HTMLElement | null = null;

	for (const node of [...container.childNodes]) {
		if (isBlock(node)) {
			paragraph = null;
		}
		else if (paragraph) {
			paragraph.append(node);
		}
		else if (hasContent(node)) {
			paragraph = document.createElement('p');
			node.replaceWith(paragraph);
			paragraph.append(node);
		}
	}
};
