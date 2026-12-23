import { safeSchemes } from '#internal/html/safe-schemes';

/** Адрес, который ввёл человек. `null`: пусто или такой адрес опасен. */
export const normalizeUrl = (text: string): string | null => {
	const url = text.trim();

	if (url === '') {
		return null;
	}

	// браузер пропускает переводы строк внутри `java\nscript:`
	// eslint-disable-next-line no-control-regex
	const compact = url.replace(/[\u0000-\u0020\u00A0]/g, '');
	const scheme = /^([a-z][a-z\d+.-]*):(?!\d+(?:[/?#]|$))/i.exec(compact)?.[1];

	if (scheme !== undefined) {
		return safeSchemes.includes(scheme.toLowerCase()) ? url : null;
	}

	if (/^[/#?.]/.test(url)) {
		return url;
	}

	if (/\s/.test(url.split(/[/?#]/)[0] ?? '')) {
		return null;
	}

	return /^[^\s@/?#]+@[^\s@/?#]+\.[^\s@/?#]+$/.test(url) ? `mailto:${url}` : `https://${url}`;
};
