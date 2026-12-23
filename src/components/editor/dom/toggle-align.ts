import type { EditorAlign } from './dom-types';
import { dropEmptyStyle } from './drop-empty-style';
import { findImage } from './find-image';
import { getLines } from './get-lines';
import { getStyleBlocks } from './get-style-blocks';
import { hasAlign } from './has-align';
import { hasBlocks } from './has-blocks';
import { isElement } from './is-element';
import { readImageAlign } from './read-image-align';

const alignImage = (image: HTMLImageElement, align: EditorAlign | null): void => {
	const { style } = image;
	const last = readImageAlign(image);
	style.removeProperty('float');
	image.removeAttribute('align');

	if (last === 'center') {
		for (const property of ['display', 'margin-left', 'margin-right']) {
			style.removeProperty(property);
		}
	}

	if (align === 'center') {
		style.display = 'block';
		style.marginLeft = 'auto';
		style.marginRight = 'auto';
	}
	else if (align) {
		style.float = align;
	}

	dropEmptyStyle(image);
};

/** Выравнивает выделенные абзацы, пункты и ячейки, а выделенную картинку ставит к краю или по центру. Повторно снимает. */
export const toggleAlign = (root: HTMLElement, range: Range, align: EditorAlign): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const isOn = !hasAlign(root, range, align);
	const image = findImage(root, range);

	if (image && align !== 'justify') {
		alignImage(image, isOn ? align : null);

		return;
	}

	const blocks = getStyleBlocks(
		root,
		range,
		getLines(root, range),
		(block) => isElement(block, 'LI', 'TD', 'TH', 'CAPTION') || !hasBlocks(block)
	);

	for (const block of blocks) {
		block.style.removeProperty('text-align');
		block.removeAttribute('align');

		if (isOn) {
			block.style.textAlign = align;
		}

		dropEmptyStyle(block);
	}

	// выравнивание пришло снаружи, от ячейки или цитаты: отменяем его внутри
	if (!isOn && align !== 'left' && hasAlign(root, range, align)) {
		for (const block of blocks) {
			block.style.textAlign = 'left';
		}
	}
};
