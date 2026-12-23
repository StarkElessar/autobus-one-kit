import type { EditorFormat } from './dom-types';
import { hasFormat } from './has-format';
import { isBareSpan } from './is-bare-span';
import { isElement } from './is-element';
import { isFormatted } from './is-formatted';
import { mergeShells } from './merge-shells';
import { putCaretMark } from './put-caret-mark';
import { readFormat } from './read-format';
import { selectTexts } from './select-texts';
import { splitSelectedTexts } from './split-selected-texts';
import { stripInline } from './strip-inline';
import { wrapNode } from './wrap-node';

const formats: Record<EditorFormat, { tag: 'strong' | 'em' | 'u'; tags: string[]; property: string; plain: string }> = {
	bold: { tag: 'strong', tags: ['STRONG', 'B'], property: 'font-weight', plain: 'normal' },
	italic: { tag: 'em', tags: ['EM', 'I'], property: 'font-style', plain: 'normal' },
	underline: { tag: 'u', tags: ['U'], property: 'text-decoration', plain: '' }
};

/** Всё выделенное оформлено: снимает, иначе ставит на всё. Без выделения готовит место для того, что напечатают. */
export const toggleFormat = (root: HTMLElement, range: Range, format: EditorFormat): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const { tag, tags, property, plain } = formats[format];
	const isOn = !hasFormat(root, range, format);
	const { collapsed } = range;
	const texts = collapsed ? [putCaretMark(root, range)] : splitSelectedTexts(range);

	for (const text of texts) {
		if (isOn) {
			if (!isFormatted(root, text, format)) {
				wrapNode(text, tag);
			}

			continue;
		}

		stripInline(
			root,
			text,
			(element) => readFormat(element, format) === true,
			(element) => {
				element.style.removeProperty(property);

				if (!isElement(element, ...tags)) {
					return isBareSpan(element);
				}

				if (!element.getAttribute('style')) {
					return true;
				}

				// у тега есть и другие стили: они переезжают в span
				const span = document.createElement('span');
				span.style.cssText = element.style.cssText;
				span.append(...element.childNodes);
				element.replaceChildren(span);

				return true;
			}
		);

		// так оформлен сам абзац: делить его нельзя, отменяем внутри
		if (plain && isFormatted(root, text, format)) {
			wrapNode(text, 'span').style.setProperty(property, plain);
		}
	}

	mergeShells(root, texts);
	selectTexts(root, range, texts);

	if (collapsed) {
		range.collapse(false);
	}
};
