import type { EditorFormat } from './dom-types';
import { hasFormat } from './has-format';
import { isFormatted } from './is-formatted';
import { mergeShells } from './merge-shells';
import { putCaretMark } from './put-caret-mark';
import { selectTexts } from './select-texts';
import { splitSelectedTexts } from './split-selected-texts';
import { formatViews, stripFormat } from './strip-format';
import { wrapNode } from './wrap-node';

/** Всё выделенное оформлено: снимает, иначе ставит на всё. Без выделения готовит место для того, что напечатают. */
export const toggleFormat = (root: HTMLElement, range: Range, format: EditorFormat): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const { tag, property, plain, opposite } = formatViews[format];
	const isOn = !hasFormat(root, range, format);
	const { collapsed } = range;
	const texts = collapsed ? [putCaretMark(root, range)] : splitSelectedTexts(range);

	for (const text of texts) {
		if (isOn) {
			if (opposite) {
				stripFormat(root, text, opposite);
			}

			if (!isFormatted(root, text, format)) {
				wrapNode(text, tag);
			}

			continue;
		}

		stripFormat(root, text, format);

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
