import { Marked } from 'marked';

import { dropGaps } from './drop-gaps';
import { readTree } from './read-tree';
import { runGapTag, wrapRuns } from './wrap-runs';

const escapeHtml = (text: string): string => text.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Готовые сущности в адресе и подсказке `marked` оставляет как есть: их раскроет HTML. */
const escapeAttribute = (text: string): string => escapeHtml(text.replace(/&(?!#?\w+;)/g, '&amp;'));

const writeTitle = (title: string | null | undefined): string => title ? ` title="${escapeAttribute(title)}"` : '';

const marked = new Marked({
	gfm: true,
	renderer: {
		// тем же тегом зачёркивает редактор
		del({ tokens }) {
			return `<s>${this.parser.parseInline(tokens)}</s>`;
		},
		// теги через пустую строку это разные абзацы, а в готовом HTML пустой строки уже не видно
		html({ text, block }) {
			return block && !text.startsWith('</') ? `<${runGapTag}></${runGapTag}>${text}` : text;
		},
		// новая ссылка открывается в новой вкладке, как в окне ссылки. DOM здесь нельзя: опасное внутри ещё не вырезано
		link({ href, title, tokens }) {
			const content = this.parser.parseInline(tokens);

			return `<a href="${escapeAttribute(href)}"${writeTitle(title)} target="_blank">${content}</a>`;
		},
		// адрес буквальный: `marked` закодировал бы русские буквы
		image({ href, title, tokens }) {
			const alt = this.parser.parseInline(tokens, this.parser.textRenderer);

			return `<img src="${escapeAttribute(href)}" alt="${escapeAttribute(alt)}"${writeTitle(title)}>`;
		},
		tablecell({ tokens, header, align }) {
			const tag = header ? 'th' : 'td';

			return `<${tag}${align ? ` style="text-align: ${align}"` : ''}>${this.parser.parseInline(tokens)}</${tag}>`;
		}
	}
});

const parse = (markdown: string): string => {
	try {
		return marked.parse(markdown, { async: false });
	}
	catch {
		// тысячи вложенных цитат: разбор рекурсивный, и стек кончается
		return `<p>${escapeHtml(markdown.replace(/&/g, '&amp;'))}</p>`;
	}
};

/** HTML из Markdown как есть, вместе с опасным: показывать его нельзя, сначала `sanitizeHtml`. */
export const parseMarkdown = (markdown: string): string => {
	const root = readTree(parse(markdown));
	// одинокий тег на строке Markdown в абзац не ставит
	wrapRuns(root);

	for (const gap of root.querySelectorAll(runGapTag)) {
		gap.remove();
	}

	dropGaps(root);

	return root.innerHTML;
};
