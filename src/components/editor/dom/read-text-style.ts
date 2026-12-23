import type { EditorTextStyle } from './dom-types';
import { getSelectedNodes } from './get-selected-nodes';
import { hasTextStyle } from './has-text-style';

const readOne = (root: HTMLElement, node: Node, property: EditorTextStyle): string => {
	for (let current: Node | null = node; current && current !== root; current = current.parentNode) {
		if (current instanceof HTMLElement && hasTextStyle(current, property)) {
			// у <font> значение в атрибуте, в пиксели и названия его переводит браузер
			const value = current.style.getPropertyValue(property) || getComputedStyle(current).getPropertyValue(property);
			const [family = ''] = value.split(',');

			return property === 'font-family' ? family.replace(/["']/g, '').trim() : value;
		}
	}

	return '';
};

/** Шрифт или размер, заданный в тексте под курсором. `null`: не задан или в выделении он разный. */
export const readTextStyle = (root: HTMLElement, range: Range, property: EditorTextStyle): string | null => {
	const values = new Set(getSelectedNodes(root, range).map((node) => readOne(root, node, property)));
	const [value = ''] = values;

	return values.size > 1 || value === '' ? null : value;
};
