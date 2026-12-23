import type { EditorTextStyle } from './dom-types';
import { dropEmptyStyle } from './drop-empty-style';
import { fontAttributes, hasTextStyle } from './has-text-style';
import { isBareSpan } from './is-bare-span';
import { isElement } from './is-element';
import { lowerStyle } from './lower-style';
import { mergeShells } from './merge-shells';
import { putCaretMark } from './put-caret-mark';
import { selectTexts } from './select-texts';
import { splitSelectedTexts } from './split-selected-texts';
import { stripInline } from './strip-inline';
import { wrapNode } from './wrap-node';

/** Ставит выделенному цвет, шрифт или размер, `null` снимает. Прежнее значение заменяется, а не остаётся снаружи. */
export const setTextStyle = (root: HTMLElement, range: Range, property: EditorTextStyle, value: string | null): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const { collapsed } = range;
	const texts = collapsed ? [putCaretMark(root, range)] : splitSelectedTexts(range);

	for (const text of texts) {
		if (value === null) {
			lowerStyle(
				root,
				text,
				(block) => {
					const own = block.style.getPropertyValue(property);
					block.style.removeProperty(property);
					dropEmptyStyle(block);

					return own === '' ? null : (element) => {
						if (!hasTextStyle(element, property)) {
							element.style.setProperty(property, own);
						}
					};
				}
			);
		}

		stripInline(
			root,
			text,
			(element) => hasTextStyle(element, property),
			(element) => {
				element.style.removeProperty(property);

				const attribute = fontAttributes[property];

				if (attribute) {
					element.removeAttribute(attribute);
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
