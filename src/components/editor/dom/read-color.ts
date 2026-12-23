import { rgbToHex } from '../../color-picker/color';

import type { EditorColor } from './dom-types';
import { getSelectedTexts } from './get-selected-texts';
import { hasTextStyle } from './has-text-style';

/** Цвет в начале выделения, если он задан в самом тексте. */
export const readColor = (root: HTMLElement, range: Range, property: EditorColor): string | null => {
	if (!root.contains(range.commonAncestorContainer)) {
		return null;
	}

	const first = range.collapsed ? undefined : getSelectedTexts(range)[0];

	for (let node: Node | null = first?.text ?? range.startContainer; node && node !== root; node = node.parentNode) {
		if (node instanceof HTMLElement && hasTextStyle(node, property)) {
			// названия и hsl браузер переводит в rgb сам
			const [r, g, b] = (getComputedStyle(node).getPropertyValue(property).match(/[\d.]+/g) ?? []).map(Number);

			return r === undefined || g === undefined || b === undefined ? null : rgbToHex({ r, g, b });
		}
	}

	return null;
};
