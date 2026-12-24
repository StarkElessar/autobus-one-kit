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

/** Светлее этого текст чёрный: белый нужен только на почти чёрной заливке. То же число в стилях грида. */
const darkLimit = 75;

/** Воспринимаемая яркость, от 0 до 255. */
const getBrightness = (rgb: string) => {
	const [red = 0, green = 0, blue = 0] = [0, 2, 4].map((start) => Number.parseInt(rgb.slice(start, start + 2), 16));

	return red * 0.299 + green * 0.587 + blue * 0.114;
};

/** Цвет текста на заливке, такой же, как в самом гриде. */
export const getTextColor = (rgb: string) => getBrightness(rgb) > darkLimit ? '000000' : 'FFFFFF';
