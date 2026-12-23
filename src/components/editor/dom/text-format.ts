import { htmlToMarkdown } from '#internal/markdown/html-to-markdown';
import { parseMarkdown } from '#internal/markdown/parse-markdown';

import { cleanHtml } from './clean-html';
import { isSameHtml } from './is-same-html';

export type EditorTextFormat = 'html' | 'markdown';

/** HTML как есть, вместе с опасным: дальше только в `writeHtml` и `cleanHtml`. */
export const readFormat = (text: string, format: EditorTextFormat): string => format === 'markdown' ? parseMarkdown(text) : text;

/** Безопасный HTML. */
export const toHtml = (text: string, format: EditorTextFormat): string => cleanHtml(readFormat(text, format));

export const fromHtml = (html: string, format: EditorTextFormat): string => format === 'markdown' ? htmlToMarkdown(html) : html;

/** Безопасная запись того же текста в другом виде. */
export const convertText = (text: string, from: EditorTextFormat, to: EditorTextFormat): string => {
	const source = readFormat(text, from);
	const html = cleanHtml(source);

	// вырезать нечего: Markdown остаётся буквальным
	return from === 'markdown' && to === 'markdown' && html === source ? text : fromHtml(html, to);
};

/** Показал бы редактор одно и то же. */
export const isSameText = (first: string, second: string, format: EditorTextFormat): boolean => (
	first === second || isSameHtml(readFormat(first, format), readFormat(second, format))
);
