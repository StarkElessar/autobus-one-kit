import { cleanHtml } from './clean-html';

/** Показал бы редактор одно и то же. Страница может вернуть HTML в другой записи: `<P>` вместо `<p>`, другие кавычки. */
export const isSameHtml = (first: string, second: string): boolean => {
	if (first === second) {
		return true;
	}

	const html = cleanHtml(first);

	// пустое показывают по-разному: пустой список это не пустой абзац
	return html !== '' && html === cleanHtml(second);
};
