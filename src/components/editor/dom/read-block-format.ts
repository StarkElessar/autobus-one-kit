import type { EditorBlockFormat } from './dom-types';
import { findBlock } from './find-block';
import { getSelectedNodes } from './get-selected-nodes';
import { isElement } from './is-element';

const readOne = (root: HTMLElement, node: Node): EditorBlockFormat => {
	const block = findBlock(root, node);

	if (block !== root && isElement(block, 'H1', 'H2', 'H3', 'H4', 'H5', 'H6')) {
		return block.localName as EditorBlockFormat;
	}

	// абзац внутри цитаты это тоже цитата
	return [block, block.parentElement].some((element) => element !== root && root.contains(element) && isElement(element, 'BLOCKQUOTE'))
		? 'blockquote'
		: 'p';
};

/** Формат абзаца под курсором. `null`: в выделении он разный. */
export const readBlockFormat = (root: HTMLElement, range: Range): EditorBlockFormat | null => {
	const formats = new Set(getSelectedNodes(root, range).map((node) => readOne(root, node)));
	const [format = 'p'] = formats;

	return formats.size > 1 ? null : format;
};
