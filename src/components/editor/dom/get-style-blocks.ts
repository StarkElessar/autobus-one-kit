import { createFiller } from './create-filler';
import type { EditorLine } from './dom-types';
import { findBlock } from './find-block';
import { getTextRun } from './get-text-run';
import { keepRange } from './keep-range';
import { placeCaret } from './place-caret';

/**
 * Блоки, в которых стоят эти строки, без повторов. Блок, который целиком не годится, остаётся:
 * его текст сначала собирается в абзац.
 */
export const getStyleBlocks = (
	root: HTMLElement,
	range: Range,
	lines: readonly EditorLine[],
	isWhole: (block: HTMLElement) => boolean
): HTMLElement[] => {
	const blocks = new Set<HTMLElement>();
	const restore = keepRange(root, range);
	let added: HTMLElement | null = null;

	for (const { container, nodes, end } of lines) {
		const place = nodes[0] ?? end;
		// прошлая строка того же абзаца уже могла забрать эту с собой
		const block = place ? findBlock(root, place) : container;

		if (block !== root && isWhole(block)) {
			blocks.add(block);

			continue;
		}

		const paragraph = document.createElement('p');

		if (place) {
			const run = getTextRun(place);
			run[0]?.before(paragraph);
			paragraph.append(...run);
		}
		else {
			paragraph.append(createFiller());
			block.append(paragraph);
			added = paragraph;
		}

		blocks.add(paragraph);
	}

	restore();

	// в пустом поле курсору держаться было не за что
	if (added && range.collapsed && !added.contains(range.startContainer)) {
		placeCaret(range, added, 'start');
	}

	return [...blocks];
};
