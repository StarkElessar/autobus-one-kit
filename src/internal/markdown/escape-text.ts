/** Текст, в котором Markdown не увидит разметки. */
export const escapeText = (text: string): string => text
	.replace(/[\\`*[\]~]/g, '\\$&')
	// внутри слова подчёркивание ничего не значит: file_name
	.replace(/(?<![\p{L}\p{N}_])_|_(?![\p{L}\p{N}_])/gu, '\\_')
	.replace(/<(?=[a-z/!?])/gi, '\\<')
	.replace(/&(?=#?\w+;)/g, '\\&')
	.replace(/\u00A0/g, '&nbsp;')
	// адрес сам по себе стал бы ссылкой
	.replace(/\b(https?|ftp):(?=\/\/)/gi, '$1\\:')
	.replace(/\bwww\.(?=\S)/gi, (part) => `${part.slice(0, -1)}\\.`)
	.replace(/(?<=[\w.+-])@(?=[\w-])/g, '\\@');

/** То, что в начале строки значило бы список, заголовок или цитату. */
export const escapeLineStart = (line: string): string => line
	.replace(/^(?:[-+](?=\s|$)|#{1,6}(?=\s|$)|>|=+\s*$|-+\s*$)/, '\\$&')
	.replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2');
