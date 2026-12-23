import { caretMark } from './dom-types';
import { dropCaretMarks } from './drop-caret-marks';

/** Невидимый текст на месте курсора: команда оформляет его, а набранное попадает внутрь. */
export const putCaretMark = (root: HTMLElement, range: Range): Text => {
	const { startContainer } = range;

	if (startContainer instanceof Text && startContainer.data === caretMark) {
		return startContainer;
	}

	const mark = document.createTextNode(caretMark);
	range.insertNode(mark);
	dropCaretMarks(root, mark);

	return mark;
};
