import { getSelectedTexts } from './get-selected-texts';

/** То же, но крайние узлы разрезаны: каждый возвращённый узел выделен целиком. */
export const splitSelectedTexts = (range: Range): Text[] => getSelectedTexts(range).map(({ text, from, to }) => {
	if (to < text.length) {
		text.splitText(to);
	}

	return from > 0 ? text.splitText(from) : text;
});
