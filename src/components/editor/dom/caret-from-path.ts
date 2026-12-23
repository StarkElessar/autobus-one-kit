import { getTextBefore } from './get-text-before';
import { isBlock } from './is-block';
import { placeCaret } from './place-caret';
import { type DomPath, fromPath } from './range-path';

/**
 * Место курсора в содержимом, которое заменили целиком: то же, а если текст устроен иначе, ближайшее внутри строки.
 * `before` это текст, который был перед курсором: по нему место находится, когда поменялись только теги.
 */
export const caretFromPath = (root: HTMLElement, path: DomPath, before: string): Range => {
	const range = document.createRange();
	const [node, offset] = fromPath(root, path);
	range.setStart(node, offset);
	range.collapse(true);

	const next = node.childNodes[offset] ?? null;
	const beside = next ?? node.lastChild;

	// между абзацами не печатают
	if (isBlock(beside)) {
		placeCaret(range, beside, next ? 'start' : 'end');
	}

	if (getTextBefore(root, range) !== before && root.textContent.startsWith(before)) {
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		let rest = before.length;

		while (walker.nextNode()) {
			const text = walker.currentNode as Text;

			if (rest <= text.length) {
				range.setStart(text, rest);
				range.collapse(true);
				break;
			}

			rest -= text.length;
		}
	}

	return range;
};
