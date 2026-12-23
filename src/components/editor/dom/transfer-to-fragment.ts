import { sanitizeHtml } from '#internal/html/sanitize-html';

import { cleanPaste } from './clean-paste';
import { dropComments } from './drop-comments';
import { hasContent } from './has-content';
import type { EditorTransfer } from './read-transfer';
import { textToFragment } from './text-to-fragment';

/** Готовит вставку: чистит HTML или берёт простой текст, если HTML нет или в нём пусто. */
export const transferToFragment = ({ html, text }: EditorTransfer, paste: 'clean' | 'text' | 'rich'): DocumentFragment => {
	if (paste !== 'text' && html !== '') {
		const fragment = paste === 'rich' ? sanitizeHtml(html) : cleanPaste(html);
		dropComments(fragment);

		if ([...fragment.childNodes].some(hasContent)) {
			return fragment;
		}
	}

	return textToFragment(text);
};
