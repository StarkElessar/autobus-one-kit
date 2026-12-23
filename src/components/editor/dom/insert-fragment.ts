import { blocksToLines } from './blocks-to-lines';
import { deleteSelection } from './delete-selection';
import { fillEmpty } from './fill-empty';
import { findBlock } from './find-block';
import { getLineBlock } from './get-line-block';
import { isBlank } from './is-blank';
import { isBlock } from './is-block';
import { isElement } from './is-element';
import { isEmptyContent } from './is-empty-content';
import { isLayoutText } from './is-layout-text';
import { isLeafBlock } from './is-leaf-block';
import { markFiller } from './mark-filler';
import { placeCaret } from './place-caret';
import { splitAt } from './split-at';
import { wrapLines } from './wrap-lines';

const insertInline = (range: Range, fragment: DocumentFragment): void => {
	const { lastChild } = fragment;
	const { startContainer } = range;
	range.insertNode(fragment);

	// дальше набирают уже не ссылку и не прошлую строку
	if (isElement(lastChild, 'BR', 'A')) {
		range.setStartAfter(lastChild);
		range.collapse(true);
	}
	else if (lastChild) {
		placeCaret(range, lastChild, 'end');
	}

	(startContainer instanceof Text ? startContainer.parentNode : startContainer)?.normalize();
};

/** Пункты встают отдельными пунктами рядом с тем, где стоит курсор. */
const insertItems = (range: Range, item: HTMLElement, lists: readonly HTMLElement[]): void => {
	const items = lists.flatMap((list) => [...list.children]);
	const last = items[items.length - 1];
	const right = splitAt(item, range.startContainer, range.startOffset);
	item.after(...items);

	for (const side of [item, right]) {
		if (isBlank(side)) {
			side.remove();
		}
	}

	if (last) {
		placeCaret(range, last, 'end');
	}
};

/** Вставляет готовое содержимое вместо выделенного. Крайние абзацы сливаются с тем, в котором стоял курсор. */
export const insertFragment = (root: HTMLElement, range: Range, fragment: DocumentFragment): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	for (const text of [...fragment.childNodes].filter((node) => isLayoutText(node) && fragment.childNodes.length > 1)) {
		text.remove();
	}

	if (!fragment.hasChildNodes()) {
		return;
	}

	deleteSelection(root, range);

	const isPlain = ![...fragment.childNodes].some((node) => isBlock(node));
	const current = findBlock(root, range.startContainer);

	if (isEmptyContent(root) && !root.querySelector('li, img') && (current === root || !isPlain)) {
		const { lastChild } = fragment;
		root.replaceChildren(fragment);

		if (lastChild) {
			placeCaret(range, root, 'end');
		}

		return;
	}

	if (current !== root) {
		markFiller(current);
	}

	if (isPlain) {
		insertInline(range, fragment);

		return;
	}

	const block = getLineBlock(root, range);

	if (isElement(block, 'LI')) {
		const parts = [...fragment.childNodes];

		if (parts.every((node): node is HTMLElement => isElement(node, 'UL', 'OL'))) {
			insertItems(range, block, parts);
		}
		else {
			blocksToLines(fragment);
			insertInline(range, fragment);
		}

		return;
	}

	wrapLines(fragment);

	const [first] = fragment.children;

	if (fragment.children.length === 1 && isLeafBlock(first) && !isBlank(block)) {
		const inner = document.createDocumentFragment();
		inner.append(...first.childNodes);
		insertInline(range, inner);

		return;
	}

	const right = splitAt(block, range.startContainer, range.startOffset);
	const last = fragment.lastElementChild;

	if (isLeafBlock(first) && !isBlank(block)) {
		block.append(...first.childNodes);
		first.remove();
	}

	if (isLeafBlock(last) && last !== first && !isBlank(right)) {
		const { lastChild } = last;
		right.prepend(...last.childNodes);
		last.remove();

		if (lastChild) {
			placeCaret(range, lastChild, 'end');
		}
	}
	else if (fragment.lastElementChild) {
		placeCaret(range, fragment.lastElementChild, 'end');
	}
	else {
		placeCaret(range, block, 'end');
	}

	const { startContainer, startOffset } = range;
	block.after(fragment);

	if (isBlank(block)) {
		block.remove();
	}

	if (isBlank(right)) {
		right.remove();
	}

	range.setStart(startContainer, startOffset);
	range.collapse(true);

	if (!root.hasChildNodes()) {
		fillEmpty(root);
	}
};
