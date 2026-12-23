import type { EditorTool } from '../editor';

import { canOutdent } from './can-outdent';
import type { EditorBlockFormat } from './dom-types';
import { findTableCell } from './find-table-cell';
import { getLinks } from './get-links';
import { readActiveTools } from './read-active-tools';
import { readBlockFormat } from './read-block-format';
import { readTextStyle } from './read-text-style';

/** Что панель показывает о месте курсора. */
export interface EditorSelectionState {
	/** Нажатые кнопки. */
	active: readonly EditorTool[];
	/** `null`: в выделении он разный. */
	format: EditorBlockFormat | null;
	fontName: string | null;
	fontSize: string | null;
	isInTable: boolean;
	hasLinks: boolean;
	canOutdent: boolean;
}

export const emptySelectionState: EditorSelectionState = {
	active: [],
	format: 'p',
	fontName: null,
	fontSize: null,
	isInTable: false,
	hasLinks: false,
	canOutdent: false
};

export const readSelectionState = (root: HTMLElement, range: Range): EditorSelectionState => ({
	active: readActiveTools(root, range),
	format: readBlockFormat(root, range),
	fontName: readTextStyle(root, range, 'font-family'),
	fontSize: readTextStyle(root, range, 'font-size'),
	isInTable: findTableCell(root, range) !== null,
	hasLinks: getLinks(root, range).length > 0,
	canOutdent: canOutdent(root, range)
});
