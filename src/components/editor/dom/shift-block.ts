import { dropEmptyStyle } from './drop-empty-style';
import { isElement } from './is-element';

const step = 30;

/** Ячейку поле не сдвинет, у неё отступ внутри. */
const getSide = (block: HTMLElement): 'marginLeft' | 'paddingLeft' => isElement(block, 'TD', 'TH') ? 'paddingLeft' : 'marginLeft';

/** На сколько пикселей сдвинут блок. Отступ, заданный страницей, не считается. */
export const readShift = (block: HTMLElement): number => {
	const own = block.style[getSide(block)];

	return own === '' || own === 'auto' ? 0 : Math.max(0, parseFloat(getComputedStyle(block)[getSide(block)]) || 0);
};

/** Сдвигает блок на шаг вправо или обратно. */
export const shiftBlock = (block: HTMLElement, direction: 1 | -1): void => {
	const next = readShift(block) + step * direction;
	const side = getSide(block);

	if (next > 0) {
		block.style[side] = `${String(next)}px`;
	}
	else {
		block.style[side] = '';
		dropEmptyStyle(block);
	}
};
