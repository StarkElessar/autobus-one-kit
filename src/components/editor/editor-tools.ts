import type { IconDefinition } from '#icons';
import {
	alignCenterIcon,
	alignJustifyIcon,
	alignLeftIcon,
	alignRightIcon,
	boldIcon,
	clearCssIcon,
	clipboardMarkdownIcon,
	codeIcon,
	dropletIcon,
	foregroundColorIcon,
	imageIcon,
	indentIcon,
	italicIcon,
	linkIcon,
	listOrderedIcon,
	listUnorderedIcon,
	outdentIcon,
	printIcon,
	strikethroughIcon,
	subscriptIcon,
	superscriptIcon,
	tableIcon,
	underlineIcon,
	unlinkIcon
} from '#icons';
import type { KitMessageKey } from '#messages/kit-messages';

import type { EditorTool } from './editor';

/** Подписи без подстановок. */
export type EditorMessageKey = Exclude<Extract<KitMessageKey, `editor${string}`>, 'editorHeading'>;

export interface EditorToolView {
	message: EditorMessageKey;
	/** У списков вместо иконки текущее значение. */
	icon?: IconDefinition;
	/** Кнопка остаётся нажатой, пока курсор стоит в таком тексте. */
	canStay?: boolean;
}

export const editorTools: Record<EditorTool, EditorToolView> = {
	format: { message: 'editorFormat' },
	fontName: { message: 'editorFontName' },
	fontSize: { message: 'editorFontSize' },
	bold: { message: 'editorBold', icon: boldIcon, canStay: true },
	italic: { message: 'editorItalic', icon: italicIcon, canStay: true },
	underline: { message: 'editorUnderline', icon: underlineIcon, canStay: true },
	strikethrough: { message: 'editorStrikethrough', icon: strikethroughIcon, canStay: true },
	subscript: { message: 'editorSubscript', icon: subscriptIcon, canStay: true },
	superscript: { message: 'editorSuperscript', icon: superscriptIcon, canStay: true },
	foreColor: { message: 'editorForeColor', icon: foregroundColorIcon },
	backColor: { message: 'editorBackColor', icon: dropletIcon },
	cleanFormatting: { message: 'editorClearFormat', icon: clearCssIcon },
	alignLeft: { message: 'editorAlignLeft', icon: alignLeftIcon, canStay: true },
	alignCenter: { message: 'editorAlignCenter', icon: alignCenterIcon, canStay: true },
	alignRight: { message: 'editorAlignRight', icon: alignRightIcon, canStay: true },
	alignJustify: { message: 'editorAlignJustify', icon: alignJustifyIcon, canStay: true },
	orderedList: { message: 'editorOrderedList', icon: listOrderedIcon, canStay: true },
	unorderedList: { message: 'editorUnorderedList', icon: listUnorderedIcon, canStay: true },
	outdent: { message: 'editorOutdent', icon: outdentIcon },
	indent: { message: 'editorIndent', icon: indentIcon },
	link: { message: 'editorLink', icon: linkIcon, canStay: true },
	unlink: { message: 'editorUnlink', icon: unlinkIcon },
	image: { message: 'editorImage', icon: imageIcon },
	table: { message: 'editorTable', icon: tableIcon },
	html: { message: 'editorHtml', icon: codeIcon, canStay: true },
	markdown: { message: 'editorMarkdown', icon: clipboardMarkdownIcon, canStay: true },
	print: { message: 'editorPrint', icon: printIcon }
};

/** Полный набор, `tools='full'`. */
export const fullEditorTools: readonly EditorTool[] = Object.keys(editorTools) as EditorTool[];

/** Стандартный набор, порядок как у Kendo. Свои инструменты добавляют рядом: `[...basicEditorTools, <Assistant key='assistant'/>]`. */
export const basicEditorTools: readonly EditorTool[] = [
	'bold',
	'italic',
	'underline',
	'orderedList',
	'unorderedList',
	'backColor',
	'foreColor',
	'cleanFormatting',
	'link',
	'image',
	'html',
	'markdown'
];
