import type { IconDefinition } from '#icons';
import {
	boldIcon,
	clearCssIcon,
	codeIcon,
	dropletIcon,
	foregroundColorIcon,
	imageIcon,
	italicIcon,
	linkIcon,
	listOrderedIcon,
	listUnorderedIcon,
	underlineIcon
} from '#icons';
import type { KitMessageKey } from '#messages/kit-messages';

import type { EditorTool } from './editor';

export interface EditorToolView {
	message: Extract<KitMessageKey, `editor${string}`>;
	icon: IconDefinition;
}

export const editorTools: Record<EditorTool, EditorToolView> = {
	bold: { message: 'editorBold', icon: boldIcon },
	italic: { message: 'editorItalic', icon: italicIcon },
	underline: { message: 'editorUnderline', icon: underlineIcon },
	orderedList: { message: 'editorOrderedList', icon: listOrderedIcon },
	unorderedList: { message: 'editorUnorderedList', icon: listUnorderedIcon },
	backColor: { message: 'editorBackColor', icon: dropletIcon },
	foreColor: { message: 'editorForeColor', icon: foregroundColorIcon },
	cleanFormatting: { message: 'editorClearFormat', icon: clearCssIcon },
	link: { message: 'editorLink', icon: linkIcon },
	image: { message: 'editorImage', icon: imageIcon },
	html: { message: 'editorHtml', icon: codeIcon }
};

/** Стандартный набор, порядок как у Kendo. Свои инструменты добавляют рядом: `[...basicEditorTools, <Assistant key='assistant'/>]`. */
export const basicEditorTools: readonly EditorTool[] = Object.keys(editorTools) as EditorTool[];
