import type { EditorLine } from './dom-types';
import { getIndentItem } from './get-indent-item';
import { getLines } from './get-lines';
import { getStyleBlocks } from './get-style-blocks';
import { hasBlocks } from './has-blocks';
import { isElement } from './is-element';

interface IndentTargets {
	/** Верхние выделенные пункты: вложенные в них едут вместе с ними. */
	items: HTMLElement[];
	/** Абзацы и ячейки вне списков. */
	blocks: HTMLElement[];
}

/** Что сдвигает отступ. */
export const getIndentTargets = (root: HTMLElement, range: Range): IndentTargets => {
	const items = new Set<HTMLElement>();
	const lines: EditorLine[] = [];

	for (const line of getLines(root, range)) {
		const item = getIndentItem(root, line.container);

		if (item) {
			items.add(item);
		}
		else {
			lines.push(line);
		}
	}

	return {
		items: [...items].filter((item) => ![...items].some((other) => other !== item && other.contains(item))),
		blocks: getStyleBlocks(root, range, lines, (block) => isElement(block, 'TD', 'TH', 'CAPTION') || !hasBlocks(block))
	};
};
