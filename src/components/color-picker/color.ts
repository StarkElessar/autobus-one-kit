export interface Rgb {
	r: number;
	g: number;
	b: number;
}

export interface Hsv {
	h: number;
	s: number;
	v: number;
}

export function toHex(text: string | null | undefined): string | null {
	if (text == null) {
		return null;
	}

	const value = text.trim();
	const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
	const digits = match?.[1]?.toLowerCase();

	if (!digits) {
		return null;
	}

	if (digits.length === 3) {
		const r = digits.charAt(0);
		const g = digits.charAt(1);
		const b = digits.charAt(2);

		return `#${r}${r}${g}${g}${b}${b}`;
	}

	return `#${digits}`;
}

export function hexToRgb(hex: string): Rgb {
	return {
		r: Number.parseInt(hex.slice(1, 3), 16),
		g: Number.parseInt(hex.slice(3, 5), 16),
		b: Number.parseInt(hex.slice(5, 7), 16)
	};
}

const clampChannel = (value: number): number => Math.min(255, Math.max(0, Math.round(value)));
const channelToHex = (value: number): string => clampChannel(value).toString(16).padStart(2, '0');

export function rgbToHex({ r, g, b }: Rgb): string {
	return `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`;
}

export function rgbToHsv(rgb: Rgb): Hsv {
	const r = rgb.r / 255;
	const g = rgb.g / 255;
	const b = rgb.b / 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const delta = max - min;
	let h = 0;

	if (delta !== 0) {
		if (max === r) {
			h = (g - b) / delta + 6;
		}
		else if (max === g) {
			h = (b - r) / delta + 2;
		}
		else {
			h = (r - g) / delta + 4;
		}
		h = (h % 6) * 60;
		if (h >= 360) {
			h -= 360;
		}
	}

	return {
		h,
		s: max === 0 ? 0 : delta / max,
		v: max
	};
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
	const hue = ((h % 360) + 360) % 360;
	const saturation = Math.min(1, Math.max(0, s));
	const value = Math.min(1, Math.max(0, v));
	const chroma = value * saturation;
	const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
	const m = value - chroma;
	let r = 0;
	let g = 0;
	let b = 0;

	if (hue < 60) {
		r = chroma;
		g = x;
	}
	else if (hue < 120) {
		r = x;
		g = chroma;
	}
	else if (hue < 180) {
		g = chroma;
		b = x;
	}
	else if (hue < 240) {
		g = x;
		b = chroma;
	}
	else if (hue < 300) {
		r = x;
		b = chroma;
	}
	else {
		r = chroma;
		b = x;
	}

	return {
		r: clampChannel((r + m) * 255),
		g: clampChannel((g + m) * 255),
		b: clampChannel((b + m) * 255)
	};
}

export const defaultPalette: readonly string[] = [
	'#000000', '#7f7f7f', '#880015', '#ed1c24', '#ff7f27', '#fff200', '#22b14c', '#00a2e8', '#3f48cc', '#a349a4',
	'#ffffff', '#c3c3c3', '#b97a57', '#ffaec9', '#ffc90e', '#efe4b0', '#b5e61d', '#99d9ea', '#7092be', '#c8bfe7'
];
