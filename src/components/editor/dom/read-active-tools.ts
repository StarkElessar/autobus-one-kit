import type { EditorTool } from '../editor';

import { findLink } from './find-link';
import { hasFormat } from './has-format';
import { hasList } from './has-list';

/** Какие кнопки нажаты: оформление под курсором. */
export const readActiveTools = (root: HTMLElement, range: Range): EditorTool[] => {
	const isActive: Partial<Record<EditorTool, boolean>> = {
		bold: hasFormat(root, range, 'bold'),
		italic: hasFormat(root, range, 'italic'),
		underline: hasFormat(root, range, 'underline'),
		orderedList: hasList(root, range, 'ol'),
		unorderedList: hasList(root, range, 'ul'),
		link: findLink(root, range) !== null
	};

	return (Object.keys(isActive) as EditorTool[]).filter((tool) => isActive[tool]);
};
