import { findLink } from './find-link';

/** Текст для окна ссылки. `null`: внутри есть картинка или оформление, заменить их текстом нельзя. */
export const readLinkText = (root: HTMLElement, range: Range): string | null => {
	const content = findLink(root, range) ?? range.cloneContents();

	return content.childElementCount > 0 ? null : content.textContent;
};
