import { readImage } from './read-image';

export interface EditorImage {
	src: string;
	hint: string;
	/** Пиксели, пустая строка значит «как в файле». */
	width: string;
	height: string;
}

const setAttribute = (image: HTMLImageElement, name: string, value: string): void => {
	if (value === '') {
		image.removeAttribute(name);
	}
	else {
		image.setAttribute(name, value);
	}
};

/** Записывает в картинку то, что ввели в окне. Чего не меняли, остаётся как было. */
export const applyImage = (image: HTMLImageElement, { src, hint, ...size }: EditorImage): void => {
	const last = readImage(image);

	if (src !== last.src) {
		image.setAttribute('src', src);
		// файл ещё загружается, но человек уже выбрал другую картинку
		image.removeAttribute('data-editor-upload');
	}

	setAttribute(image, 'alt', hint);
	setAttribute(image, 'title', hint);

	for (const side of ['width', 'height'] as const) {
		if (size[side] !== last[side]) {
			// размер из стиля сильнее атрибута
			image.style.removeProperty(side);
			setAttribute(image, side, size[side]);
		}
	}

	if (image.getAttribute('style') === '') {
		image.removeAttribute('style');
	}
};
