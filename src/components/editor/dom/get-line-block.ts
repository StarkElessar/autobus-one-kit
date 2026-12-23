import { findBlock } from './find-block';
import { getTextRun } from './get-text-run';
import { isBlock } from './is-block';
import { isElement } from './is-element';
import { isLeafBlock } from './is-leaf-block';
import { keepRange } from './keep-range';

/**
 * Абзац или пункт списка, в котором стоит курсор. Голый текст в самом поле, ячейке или цитате сначала собирается в абзац.
 */
export const getLineBlock = (root: HTMLElement, range: Range): HTMLElement => {
	const block = findBlock(root, range.startContainer);

	if (block !== root && (isLeafBlock(block) || isElement(block, 'LI'))) {
		const { parentElement } = block;

		return isElement(parentElement, 'LI') && parentElement !== root ? parentElement : block;
	}

	let place: ChildNode | null;

	if (range.startContainer === block) {
		place = block.childNodes[range.startOffset] ?? block.lastChild;

		if (isBlock(place) && place.previousSibling && !isBlock(place.previousSibling)) {
			place = place.previousSibling;
		}
	}
	else {
		place = range.startContainer as ChildNode;

		while (place.parentElement && place.parentElement !== block) {
			place = place.parentElement;
		}
	}

	const paragraph = document.createElement('p');

	if (!place || isBlock(place)) {
		block.insertBefore(paragraph, block.childNodes[range.startOffset] ?? null);
		range.setStart(paragraph, 0);
		range.collapse(true);

		return paragraph;
	}

	const restore = keepRange(root, range);
	const nodes = getTextRun(place);
	nodes[0]?.before(paragraph);
	paragraph.append(...nodes);
	restore();

	return paragraph;
};
