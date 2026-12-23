import { dropEmptyShells } from './drop-empty-shells';
import { fillEmpty } from './fill-empty';
import { findBlock } from './find-block';
import { getTableCells } from './get-table-cells';
import { hasContent } from './has-content';
import { intersectRange } from './intersect-range';
import { isElement } from './is-element';
import { placeCaret } from './place-caret';

const frameTags = ['TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR'];

/** Самая внешняя таблица вокруг узла, внутри scope. */
const findOuterTable = (scope: Node, node: Node): HTMLTableElement | null => {
	let table: HTMLTableElement | null = null;

	for (let current: Node | null = node; current && current !== scope; current = current.parentNode) {
		if (current instanceof HTMLTableElement) {
			table = current;
		}
	}

	return table;
};

/**
 * Выделение начинается или кончается в таблице и выходит за одну ячейку: стирает текст, а сами ячейки остаются.
 * Возвращает `false`, если выделение не такое.
 */
export const clearCells = (root: HTMLElement, range: Range): boolean => {
	const {
		startContainer,
		startOffset,
		endContainer,
		commonAncestorContainer: scope
	} = range;
	const frame = findBlock(root, scope);
	const own = isElement(frame, ...frameTags) && frame !== root ? frame.closest('table') : null;
	const first = own ?? findOuterTable(scope, startContainer);
	const last = own ?? findOuterTable(scope, endContainer);

	if (!first && !last) {
		return false;
	}

	const startBlock = findBlock(root, startContainer);
	const between = own ? null : range.cloneRange();

	for (const table of new Set([first, last])) {
		for (const cell of table ? [...table.caption ? [table.caption] : [], ...getTableCells(table)] : []) {
			const part = intersectRange(range, cell);

			if (part && !part.collapsed) {
				part.deleteContents();
				fillEmpty(cell);
			}
		}
	}

	if (between) {
		if (first) {
			between.setStartAfter(first);
		}

		if (last) {
			between.setEndBefore(last);
		}

		between.deleteContents();
	}

	const endBlock = endContainer.isConnected ? findBlock(root, endContainer) : null;

	// абзац под таблицей мог опустеть
	if (endBlock && endBlock !== root && !isElement(endBlock, ...frameTags) && !hasContent(endBlock)) {
		fillEmpty(endBlock);
	}
	else if (endContainer.isConnected && endContainer !== startContainer) {
		dropEmptyShells(root, endContainer);
	}

	if (isElement(startBlock, ...frameTags) && startBlock !== root) {
		placeCaret(range, startBlock, 'start');
	}
	else if (startBlock !== root && (!hasContent(startBlock) || !startContainer.isConnected)) {
		fillEmpty(startBlock);
		placeCaret(range, startBlock, 'start');
	}
	else if (startContainer instanceof Text || startOffset <= startContainer.childNodes.length) {
		range.setStart(startContainer, startOffset);
		range.collapse(true);
	}
	else {
		// вместо стёртого в ячейке остался один перенос
		placeCaret(range, startBlock, 'start');
	}

	return true;
};
