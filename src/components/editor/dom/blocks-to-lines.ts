import { isBlock } from './is-block';
import { isLayoutText } from './is-layout-text';
import { isLeafBlock } from './is-leaf-block';

/** Абзацы превращает в строки через `<br>`: так текст встаёт внутрь пункта списка. Списки и таблицы остаются. */
export const blocksToLines = (fragment: DocumentFragment): void => {
	for (const text of [...fragment.childNodes].filter(isLayoutText)) {
		text.remove();
	}

	for (const node of [...fragment.childNodes]) {
		if (!isLeafBlock(node)) {
			continue;
		}

		const { previousSibling: previous } = node;

		if (previous && !isBlock(previous)) {
			node.before(document.createElement('br'));
		}

		if (node.nextSibling && !isBlock(node.nextSibling)) {
			node.after(document.createElement('br'));
		}

		node.replaceWith(...node.childNodes);
	}
};
