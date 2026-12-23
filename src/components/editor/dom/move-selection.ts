import { copySelection } from './copy-selection';
import { deleteSelection } from './delete-selection';
import { dropEmptyShells } from './drop-empty-shells';
import { insertFragment } from './insert-fragment';
import { rangeAtEnd } from './range-at-end';

/** Переносит кусок текста на другое место. Место внутри самого куска ничего не меняет. */
export const moveSelection = (root: HTMLElement, range: Range, source: Range): void => {
	if (source.isPointInRange(range.startContainer, range.startOffset)) {
		return;
	}

	const fragment = copySelection(root, source);
	// удаление склеивает абзацы и двигает узлы, метка переезжает вместе с ними
	const mark = document.createComment('');
	range.insertNode(mark);
	deleteSelection(root, source);
	dropEmptyShells(root, source.startContainer);

	if (root.contains(mark)) {
		range.setStartBefore(mark);
	}
	else {
		range.setStart(root, rangeAtEnd(root).startOffset);
	}

	range.collapse(true);
	mark.remove();
	insertFragment(root, range, fragment);
	root.normalize();
};
