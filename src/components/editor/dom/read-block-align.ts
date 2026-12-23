import type { EditorAlign } from './dom-types';
import { isElement } from './is-element';

const aliases: Partial<Record<string, EditorAlign>> = {
	'left': 'left',
	'start': 'left',
	'-webkit-left': 'left',
	'center': 'center',
	'-webkit-center': 'center',
	'right': 'right',
	'end': 'right',
	'-webkit-right': 'right',
	'justify': 'justify'
};

/** Выравнивание, которое задаёт сам блок: стилем, старым атрибутом или тегом. */
export const readBlockAlign = (block: HTMLElement): EditorAlign | null => {
	const { textAlign } = block.style;

	if (textAlign !== '') {
		return aliases[textAlign] ?? null;
	}

	// у таблицы атрибут двигает её саму, а не текст
	const attribute = isElement(block, 'TABLE') ? null : block.getAttribute('align');

	return aliases[attribute?.toLowerCase() ?? ''] ?? (isElement(block, 'CENTER') ? 'center' : null);
};
