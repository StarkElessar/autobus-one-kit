import { getSelectedTexts } from './get-selected-texts';

/** Узлы, по которым видно оформление: тексты выделения, а без них место курсора. DOM не меняется. */
export const getSelectedNodes = (root: HTMLElement, range: Range): Node[] => {
	if (!root.contains(range.commonAncestorContainer)) {
		return [];
	}

	const texts = range.collapsed ? [] : getSelectedTexts(range).map(({ text }) => text);

	return texts.length > 0 ? texts : [range.startContainer];
};
