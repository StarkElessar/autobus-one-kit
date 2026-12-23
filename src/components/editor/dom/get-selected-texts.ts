import { isLayoutText } from './is-layout-text';

export interface SelectedText {
	text: Text;
	from: number;
	to: number;
}

const closedTags = 'select, textarea, video, audio, object, button';

/** Видимый текст выделения по узлам, DOM не меняется. */
export const getSelectedTexts = (range: Range): SelectedText[] => {
	const { startContainer, startOffset, endContainer, endOffset, commonAncestorContainer: scope } = range;
	const texts: SelectedText[] = [];

	const add = (text: Text) => {
		const from = text === startContainer ? startOffset : 0;
		const to = text === endContainer ? endOffset : text.length;

		if (from < to && !isLayoutText(text) && !text.parentElement?.closest(closedTags)) {
			texts.push({ text, from, to });
		}
	};

	if (scope instanceof Text) {
		add(scope);

		return texts;
	}

	const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
	let isInside = false;

	while (walker.nextNode()) {
		if (range.intersectsNode(walker.currentNode)) {
			isInside = true;
			add(walker.currentNode as Text);
		}
		else if (isInside) {
			break;
		}
	}

	return texts;
};
