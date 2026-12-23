import { clearCells } from './clear-cells';
import { dropEmptyShells } from './drop-empty-shells';
import { fillEmpty } from './fill-empty';
import { findBlock } from './find-block';
import { findChild } from './find-child';
import { getSelectedTexts } from './get-selected-texts';
import { hasContent } from './has-content';
import { isJoinable } from './is-joinable';
import { joinLines } from './join-lines';
import { placeCaret } from './place-caret';

/** Конец выделения в начале следующего абзаца это конец прошлого: следующий абзац не задет. */
const trimEnd = (root: HTMLElement, range: Range): void => {
	const last = getSelectedTexts(range).pop();
	const endBlock = findBlock(root, range.endContainer);

	if (last && !endBlock.contains(last.text) && range.cloneContents().querySelector('img, video, audio, iframe, table') === null) {
		range.setEnd(last.text, last.to);
	}
};

/** Удаляет выделенное. Абзацы, от которых остались начало и конец, становятся одним. */
export const deleteSelection = (root: HTMLElement, range: Range): void => {
	if (range.collapsed) {
		return;
	}

	trimEnd(root, range);

	if (clearCells(root, range)) {
		return;
	}

	const { startContainer, startOffset, endContainer, endOffset } = range;
	const startBlock = findBlock(root, startContainer);
	const endBlock = findBlock(root, endContainer);
	const isSameBlock = startBlock === endBlock;
	const canJoin = isJoinable(root, startContainer, endContainer);
	// узел, с которого начинается уцелевшая строка: номера детей после удаления будут другими
	const endNode = findChild(endBlock, endContainer) ?? endBlock.childNodes[endOffset] ?? null;

	range.deleteContents();
	range.setStart(startContainer, startOffset);
	range.collapse(true);

	if (isSameBlock) {
		// у блока без текста нет высоты, курсору в нём не за что держаться
		if (startBlock !== root && !hasContent(startBlock)) {
			fillEmpty(startBlock);
			placeCaret(range, startBlock, 'start');
		}

		return;
	}

	if (canJoin) {
		joinLines(root, range, startBlock, { block: endBlock, node: endNode });
	}
	else if (startBlock !== root && !hasContent(startBlock)) {
		fillEmpty(startBlock);
		placeCaret(range, startBlock, 'start');
	}

	if (endContainer !== range.startContainer && endContainer.isConnected) {
		dropEmptyShells(root, endContainer);
	}
};
