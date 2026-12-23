import { caretMark } from './dom-types';
import { hasContent } from './has-content';
import { isElement } from './is-element';

const shellTags = ['STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE', 'DEL', 'SUB', 'SUP', 'SPAN'];

/** Убирает невидимые символы и теги, которые из-за этого опустели. */
export const dropCaretMarks = (root: Node, kept: Text | null = null): void => {
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const marked: Text[] = [];

	while (walker.nextNode()) {
		const text = walker.currentNode as Text;

		if (text !== kept && text.data.includes(caretMark)) {
			marked.push(text);
		}
	}

	for (const text of marked) {
		text.data = text.data.split(caretMark).join('');

		if (text.data !== '') {
			continue;
		}

		let parent = text.parentElement;
		text.remove();

		while (parent && parent !== root && isElement(parent, ...shellTags) && !hasContent(parent)) {
			const { parentElement } = parent;
			parent.remove();
			parent = parentElement;
		}
	}
};
