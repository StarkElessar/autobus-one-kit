import { createFiller } from './create-filler';
import { hasContent } from './has-content';

/** В пустой блок ставит перенос: без него у блока нет высоты и курсор в него не войдёт. */
export const fillEmpty = (block: HTMLElement): void => {
	if (hasContent(block)) {
		return;
	}

	let place = block;

	// оформление, начатое в прошлой строке, продолжается в новой
	while (place.firstElementChild instanceof HTMLElement) {
		place = place.firstElementChild;
	}

	place.replaceChildren(createFiller());
};
