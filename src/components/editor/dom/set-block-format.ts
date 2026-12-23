import { breakPreLines } from './break-pre-lines';
import type { EditorBlockFormat } from './dom-types';
import { getLines } from './get-lines';
import { getStyleBlocks } from './get-style-blocks';
import { hasBlocks } from './has-blocks';
import { isElement } from './is-element';
import { isLeafBlock } from './is-leaf-block';
import { isolate } from './isolate';
import { keepRange } from './keep-range';
import { placeCaret } from './place-caret';
import { renameBlock } from './rename-block';
import { unwrap } from './unwrap';

/** Делает выделенные абзацы обычными, заголовками или цитатой. */
export const setBlockFormat = (root: HTMLElement, range: Range, format: EditorBlockFormat): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const lines = getLines(root, range).filter(({ container }) => (
		// голый текст пункта и ячейки это и так абзац
		format !== 'p' || !isElement(container, 'LI', 'TD', 'TH', 'CAPTION')
	));
	const blocks = getStyleBlocks(
		root,
		range,
		lines,
		(block) => isLeafBlock(block) || isElement(block, 'BLOCKQUOTE') && !hasBlocks(block)
	);

	for (const block of blocks) {
		if (isElement(block, 'PRE')) {
			breakPreLines(block);
		}
	}

	const restore = keepRange(root, range);
	const renamed = blocks.map((block) => {
		const { parentElement: parent } = block;
		const quote = parent !== root && isElement(parent, 'BLOCKQUOTE') ? parent : null;

		if (quote && format === 'p') {
			unwrap(isolate(quote, block));
		}

		const tag = quote && format === 'blockquote' ? 'p' : format;

		return block.localName === tag ? block : renameBlock(block, tag);
	});
	restore();

	if (renamed[0] && !root.contains(range.startContainer)) {
		placeCaret(range, renamed[0], 'start');
	}
};
