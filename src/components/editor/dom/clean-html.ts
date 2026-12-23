import { readHtml } from './read-html';
import { writeHtml } from './write-html';

/** Значение, которое редактор отдал бы для этого HTML: без опасного и с закрытыми тегами. Картинки при этом не загружаются. */
export const cleanHtml = (html: string): string => {
	const root = document.implementation.createHTMLDocument('').createElement('div');
	writeHtml(root, html);

	return readHtml(root);
};
