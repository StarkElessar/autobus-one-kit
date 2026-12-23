import { isLayoutText } from './is-layout-text';

const solidTags = 'img, br, hr, video, audio, iframe, object, embed, canvas, svg, input, select, button, textarea, math, table';

/** В узле есть что показать: буквы, пробел в строке, картинка, перенос. */
export const hasContent = (node: Node): boolean => {
	if (node instanceof Text) {
		return node.data !== '' && !isLayoutText(node);
	}

	if (!(node instanceof Element)) {
		return false;
	}

	return node.matches(solidTags) || [...node.childNodes].some(hasContent);
};
