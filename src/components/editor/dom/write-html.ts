import { sanitizeHtml } from '#internal/html/sanitize-html';

import { createFiller } from './create-filler';

/** Показывает HTML в редакторе. */
export const writeHtml = (root: HTMLElement, html: string): void => {
	root.replaceChildren(sanitizeHtml(html, root.ownerDocument));

	// у пустого абзаца нет высоты: курсор в него не встанет, и текст пойдёт мимо
	for (const block of root.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, td, th')) {
		if (!block.hasChildNodes()) {
			block.append(createFiller('hidden'));
		}
	}
};
