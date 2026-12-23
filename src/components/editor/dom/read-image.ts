import type { EditorImage } from './apply-image';

/** Размер в пикселях: атрибут или стиль. Проценты в окне не показать, они остаются как есть. */
const readSide = (image: HTMLImageElement, side: 'width' | 'height'): string => {
	const pixels = /^([\d.]+)px$/.exec(image.style[side])?.[1];

	return pixels === undefined ? image.getAttribute(side) ?? '' : String(Math.round(Number(pixels)));
};

/** Данные картинки для окна. */
export const readImage = (image: HTMLImageElement): EditorImage => ({
	src: image.getAttribute('src') ?? '',
	hint: image.alt || image.title,
	width: readSide(image, 'width'),
	height: readSide(image, 'height')
});
