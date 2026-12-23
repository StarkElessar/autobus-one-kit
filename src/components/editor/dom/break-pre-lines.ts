/** Переводы строк видны только в `<pre>`: ставит вместо них `<br>`, выделение остаётся на тех же буквах. */
export const breakPreLines = (block: HTMLElement): void => {
	const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
	const texts: Text[] = [];

	while (walker.nextNode()) {
		texts.push(walker.currentNode as Text);
	}

	for (const text of texts) {
		let rest = text;

		for (let index = rest.data.indexOf('\n'); index >= 0; index = rest.data.indexOf('\n')) {
			rest = rest.splitText(index);
			rest.deleteData(0, 1);
			rest.before(document.createElement('br'));
		}
	}
};
