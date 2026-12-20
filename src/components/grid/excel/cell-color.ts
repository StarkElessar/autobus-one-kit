/** Цвет, который видит страница: переменные темы уже подставлены. Без такой переменной выходит прозрачный. */
const resolveColor = (color: string) => {
	const probe = document.createElement('i');

	probe.style.backgroundColor = color;
	document.body.append(probe);

	const { backgroundColor } = getComputedStyle(probe);

	probe.remove();

	return backgroundColor;
};

/** Цвет CSS в виде `RRGGBB`. `null`, если это не цвет или его не видно. */
const readColor = (color: string) => {
	const canvas = document.createElement('canvas');

	canvas.width = 1;
	canvas.height = 1;

	const context = canvas.getContext('2d');

	if (!context) {
		return null;
	}

	const readPixel = () => [...context.getImageData(0, 0, 1, 1).data];

	context.fillStyle = resolveColor(color);
	context.fillRect(0, 0, 1, 1);

	if (readPixel()[3] === 0) {
		return null;
	}

	// полупрозрачный цвет ложится на белый, как на листе
	context.globalCompositeOperation = 'destination-over';
	context.fillStyle = '#fff';
	context.fillRect(0, 0, 1, 1);

	return readPixel()
		.slice(0, 3)
		.map((channel) => channel.toString(16).padStart(2, '0'))
		.join('')
		.toUpperCase();
};

/** Помнит цвета одного файла: их мало, а ячеек тысячи. К следующему файлу тема могла смениться. */
export const createColorReader = () => {
	const colors = new Map<string, string | null>();

	return (color: string | null | undefined) => {
		if (!color) {
			return null;
		}

		let known = colors.get(color);

		if (known === undefined) {
			known = readColor(color);
			colors.set(color, known);
		}

		return known;
	};
};

/** Светлота из OKLCH, от 0 до 1: по ней же цвет текста выбирает сам грид. */
const getLightness = (rgb: string) => {
	const [red = 0, green = 0, blue = 0] = [0, 2, 4].map((start) => {
		const channel = Number.parseInt(rgb.slice(start, start + 2), 16) / 255;

		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});

	return 0.2104542553 * Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
		+ 0.793617785 * Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
		- 0.0040720468 * Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
};

/** Чёрный текст на светлой заливке, белый на тёмной. */
export const getTextColor = (rgb: string) => getLightness(rgb) > 0.65 ? '000000' : 'FFFFFF';
