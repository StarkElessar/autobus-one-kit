/** Адрес картинки, который ввёл человек. `null`: пусто или это не адрес картинки. */
export const normalizeImageUrl = (text: string): string | null => {
	const url = text.trim();
	// браузер пропускает переводы строк внутри `java\nscript:`
	// eslint-disable-next-line no-control-regex
	const compact = url.replace(/[\u0000-\u0020\u00A0]/g, '');
	const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(compact);

	return url === '' || hasScheme && !/^(?:https?:|blob:|cid:|data:image\/)/i.test(compact) ? null : url;
};
