import type { EditorColor } from './dom-types';
import { hasColor } from './has-color';
import { isBareSpan } from './is-bare-span';
import { isElement } from './is-element';
import { mergeShells } from './merge-shells';
import { putCaretMark } from './put-caret-mark';
import { selectTexts } from './select-texts';
import { splitSelectedTexts } from './split-selected-texts';
import { stripInline } from './strip-inline';
import { wrapNode } from './wrap-node';

/** Красит выделенное, `null` снимает цвет. Прежний цвет заменяется, а не остаётся снаружи. */
export const setColor = (root: HTMLElement, range: Range, property: EditorColor, value: string | null): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const { collapsed } = range;
	const texts = collapsed ? [putCaretMark(root, range)] : splitSelectedTexts(range);

	for (const text of texts) {
		stripInline(
			root,
			text,
			(element) => hasColor(element, property),
			(element) => {
				element.style.removeProperty(property);

				if (property === 'color') {
					element.removeAttribute('color');
				}

				return isBareSpan(element);
			}
		);

		if (value !== null) {
			const { parentElement: parent } = text;
			const own = isElement(parent, 'SPAN') && parent.childNodes.length === 1 ? parent : wrapNode(text, 'span');
			own.style.setProperty(property, value);
		}
	}

	mergeShells(root, texts);
	selectTexts(root, range, texts);

	if (collapsed) {
		range.collapse(false);
	}
};
