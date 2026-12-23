/** Простой текст: строки через `<br>`, угловые скобки остаются буквами. Отступы не схлопываются. */
export const textToFragment = (text: string): DocumentFragment => {
	const fragment = document.createDocumentFragment();
	const lines = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');

	for (const [index, line] of lines.entries()) {
		if (index > 0) {
			fragment.append(document.createElement('br'));
		}

		if (line !== '') {
			fragment.append(line.replace(/\t/g, '    ').replace(/(^| ) /g, '$1\u00A0'));
		}
	}

	return fragment;
};
