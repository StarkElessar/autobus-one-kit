import { isElement } from './is-element';

/** Меняет тег блока, содержимое, атрибуты и выравнивание остаются. */
export const renameBlock = (block: HTMLElement, tag: string): HTMLElement => {
	const renamed = document.createElement(tag);

	for (const { name, value } of [...block.attributes]) {
		renamed.setAttribute(name, value);
	}

	// `<center>` выравнивал самим тегом
	if (isElement(block, 'CENTER') && renamed.style.textAlign === '') {
		renamed.style.textAlign = 'center';
	}

	renamed.append(...block.childNodes);
	block.replaceWith(renamed);

	return renamed;
};
