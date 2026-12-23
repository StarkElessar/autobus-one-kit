import { isBlockNode } from './is-block-node';

/** Убирает переносы строк перед блоками и в конце блока: на экране их нет, а в редакторе курсор встал бы между абзацами. */
export const dropGaps = (root: HTMLElement): void => {
	const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const gaps: Text[] = [];

	while (walker.nextNode()) {
		const text = walker.currentNode as Text;
		const { parentElement: parent, nextSibling } = text;

		if (
			/^[ \t\r\n\f]*$/.test(text.data)
			&& (parent === root || isBlockNode(parent) && !parent.matches('pre'))
			&& (!nextSibling || isBlockNode(nextSibling))
		) {
			gaps.push(text);
		}
	}

	for (const gap of gaps) {
		gap.remove();
	}
};
