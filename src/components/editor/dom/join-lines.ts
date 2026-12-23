import { dropEmptyShells } from './drop-empty-shells';
import { fillEmpty } from './fill-empty';
import { findChild } from './find-child';
import { hasContent } from './has-content';
import { isBlank } from './is-blank';
import { isBlock } from './is-block';
import { isElement } from './is-element';
import { isLeafBlock } from './is-leaf-block';
import { markFiller } from './mark-filler';
import { placeCaret } from './place-caret';

/** Убирает опустевшие блоки, но не те, в которых стоит курсор. */
const pruneEmpty = (root: HTMLElement, element: HTMLElement | null, kept: HTMLElement): void => {
	let current = element;

	while (
		current && current !== root && !current.contains(kept)
		&& !isElement(current, 'TD', 'TH', 'CAPTION') && !hasContent(current)
	) {
		const { parentElement } = current;
		current.remove();
		current = parentElement;
	}
};

/** Строка в начале блока: до вложенного блока, а в голом тексте до переноса. */
const takeLine = (block: HTMLElement, from: ChildNode | null): ChildNode[] => {
	const isWhole = isLeafBlock(block) || isElement(block, 'LI');
	const nodes: ChildNode[] = [];

	for (let node = from; node && !isBlock(node); node = node.nextSibling) {
		if (!isWhole && isElement(node, 'BR')) {
			node.remove();
			break;
		}

		nodes.push(node);
	}

	return nodes;
};

interface LineStart {
	block: HTMLElement;
	node: ChildNode | null;
}

/** Приклеивает строку, которая начинается в `end`, к месту курсора в другом блоке. */
export const joinLines = (root: HTMLElement, range: Range, startBlock: HTMLElement, end: LineStart): void => {
	const isStartLine = startBlock !== root && (isLeafBlock(startBlock) || isElement(startBlock, 'LI'));
	const { startContainer, startOffset } = range;
	const child = findChild(startBlock, startContainer) ?? startBlock.childNodes[startOffset - 1] ?? null;

	// перед курсором нет строки, к которой можно приклеить: остаётся следующий абзац как есть
	if (!isStartLine && (!child || isBlock(child)) || isLeafBlock(startBlock) && startBlock !== root && !hasContent(startBlock)) {
		if (end.block !== root && hasContent(end.block)) {
			if (isStartLine) {
				startBlock.remove();
			}

			markFiller(end.block);
			placeCaret(range, end.block, 'start');

			return;
		}
	}

	// от пустого абзаца склеивать нечего, его перенос держал только его самого
	if (end.block !== root && isBlank(end.block)) {
		end.block.replaceChildren();
	}

	const nodes = takeLine(end.block, end.block.contains(end.node) ? end.node : null);
	const last = nodes[nodes.length - 1];

	if (child) {
		child.after(...nodes);
	}
	else {
		startBlock.prepend(...nodes);
	}

	if (end.block !== root && !isElement(end.block, 'TD', 'TH', 'CAPTION') && !end.block.contains(startBlock)) {
		// вложенный список переживает свой пункт
		const rest = [...end.block.childNodes].filter(hasContent);

		if (isElement(startBlock, 'LI')) {
			startBlock.append(...rest);
		}
		else if (isStartLine) {
			startBlock.after(...rest);
		}

		pruneEmpty(root, end.block, startBlock);
	}

	// дальше шла уже другая строка голого текста
	if (!isStartLine && last?.nextSibling && !isBlock(last.nextSibling) && !isElement(last.nextSibling, 'BR')) {
		last.after(document.createElement('br'));
	}

	if (hasContent(startBlock)) {
		dropEmptyShells(root, startContainer);
	}
	else if (startBlock !== root) {
		fillEmpty(startBlock);
		placeCaret(range, startBlock, 'start');
	}
};
