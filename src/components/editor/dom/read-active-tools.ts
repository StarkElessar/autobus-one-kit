import type { EditorTool } from '../editor';

import { findLink } from './find-link';
import { hasAlign } from './has-align';
import { hasFormat } from './has-format';
import { hasList } from './has-list';

/** Какие кнопки нажаты: оформление под курсором. */
export const readActiveTools = (root: HTMLElement, range: Range): EditorTool[] => {
	const isActive: Partial<Record<EditorTool, boolean>> = {
		bold: hasFormat(root, range, 'bold'),
		italic: hasFormat(root, range, 'italic'),
		underline: hasFormat(root, range, 'underline'),
		strikethrough: hasFormat(root, range, 'strikethrough'),
		subscript: hasFormat(root, range, 'subscript'),
		superscript: hasFormat(root, range, 'superscript'),
		alignLeft: hasAlign(root, range, 'left'),
		alignCenter: hasAlign(root, range, 'center'),
		alignRight: hasAlign(root, range, 'right'),
		alignJustify: hasAlign(root, range, 'justify'),
		orderedList: hasList(root, range, 'ol'),
		unorderedList: hasList(root, range, 'ul'),
		link: findLink(root, range) !== null
	};

	return (Object.keys(isActive) as EditorTool[]).filter((tool) => isActive[tool]);
};
