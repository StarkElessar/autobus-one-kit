import createPurifier, { type DOMPurify } from 'dompurify';

import { renameAttribute } from './rename-attribute';
import { safeSchemes } from './safe-schemes';

// знакомые схемы, адреса без схемы и обычные слова: DOMPurify проверяет этим почти все атрибуты
const safeValue = new RegExp(`^(?:(?:${safeSchemes.join('|')}):|[^a-z]|[a-z+.\\-]+(?:[^a-z+.\\-:]|$))`, 'i');

/** `srcset` это список адресов, а DOMPurify смотрит только на начало. */
const hasUnsafeSource = (sources: string): boolean => sources.split(/[\s,]+/).some((part) => (
	!safeValue.test(part) && part !== '' && !/^data:image\//i.test(part)
));

let purifier: DOMPurify | null = null;

/** Вырезает всё, что может выполниться, и теги `<style>`. Остальная разметка остаётся. `<iframe>` не загружается: адрес спрятан. */
export const sanitizeHtml = (html: string, owner = document): DocumentFragment => {
	// свой экземпляр: обработчики, которые страница повесила на общий, сюда не попадут
	purifier ??= createPurifier(window);

	const clean = purifier.sanitize(html, {
		RETURN_DOM_FRAGMENT: true,
		// иначе комментарий в самом начале теряется
		FORCE_BODY: true,
		FORBID_TAGS: ['style'],
		ADD_TAGS: ['iframe', 'noindex', '#comment'],
		ADD_ATTR: ['target', 'allow', 'allowfullscreen', 'frameborder', 'scrolling'],
		ALLOWED_URI_REGEXP: safeValue
	});
	const fragment = owner.createDocumentFragment();

	// null бывает только в среде без DOM
	if (clean) {
		fragment.append(...owner.importNode(clean, true).childNodes);
	}

	for (const image of fragment.querySelectorAll('[srcset]')) {
		if (hasUnsafeSource(image.getAttribute('srcset') ?? '')) {
			image.removeAttribute('srcset');
		}
	}

	// служебные атрибуты ставит только сам редактор. Адрес видео приходит с ними, когда его вырезали и вставляют обратно
	for (const element of fragment.querySelectorAll('[data-editor-src], [data-editor-upload], [data-editor-filler]')) {
		const src = element.getAttribute('data-editor-src') ?? '';

		if (!element.matches('iframe:not([src])') || !/^(?:https?:\/\/|\/)/i.test(src)) {
			element.removeAttribute('data-editor-src');
		}

		element.removeAttribute('data-editor-upload');
		element.removeAttribute('data-editor-filler');
	}

	for (const frame of fragment.querySelectorAll('iframe[src]')) {
		renameAttribute(frame, 'src', 'data-editor-src');
	}

	return fragment;
};
