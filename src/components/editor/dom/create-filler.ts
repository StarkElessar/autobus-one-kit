/**
 * Перенос, который держит открытой пустую строку. Наружу попадает, только если строка так и осталась пустой.
 * `'hidden'` ставится в пустые абзацы страницы и наружу не попадает никогда.
 */
export const createFiller = (kind: '' | 'hidden' = ''): HTMLBRElement => {
	const filler = document.createElement('br');
	filler.dataset['editorFiller'] = kind;

	return filler;
};
