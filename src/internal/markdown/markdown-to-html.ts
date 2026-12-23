import { sanitizeHtml } from '#internal/html/sanitize-html';

import { parseMarkdown } from './parse-markdown';

/** Безопасный HTML из Markdown: без скриптов, обработчиков событий и чужих страниц в рамке. */
export const markdownToHtml = (markdown: string): string => {
	const page = document.implementation.createHTMLDocument('');
	const root = page.createElement('div');
	root.append(sanitizeHtml(parseMarkdown(markdown), page));

	for (const frame of root.querySelectorAll('iframe')) {
		frame.remove();
	}

	return root.innerHTML;
};
