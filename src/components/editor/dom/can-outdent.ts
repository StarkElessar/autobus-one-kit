import { findBlock } from './find-block';
import { getIndentItem } from './get-indent-item';
import { getSelectedNodes } from './get-selected-nodes';
import { isNestedItem } from './is-nested-item';
import { readShift } from './shift-block';

/** Есть что сдвинуть обратно. */
export const canOutdent = (root: HTMLElement, range: Range): boolean => getSelectedNodes(root, range).some((node) => {
	const item = getIndentItem(root, node);

	if (item) {
		return isNestedItem(root, item) || item.parentElement !== null && readShift(item.parentElement) > 0;
	}

	const block = findBlock(root, node);

	return block !== root && readShift(block) > 0;
});
