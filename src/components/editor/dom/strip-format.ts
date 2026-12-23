import type { EditorFormat } from './dom-types';
import { dropEmptyStyle } from './drop-empty-style';
import { isBareSpan } from './is-bare-span';
import { isElement } from './is-element';
import { lowerStyle } from './lower-style';
import { readFormat } from './read-format';
import { stripInline } from './strip-inline';

export interface EditorFormatView {
	tag: 'strong' | 'em' | 'u' | 's' | 'sub' | 'sup';
	/** Теги, которые значат то же самое. */
	tags: string[];
	property: string;
	/** Значение, которое отменяет оформление абзаца внутри него. Пустое: отменить нельзя. */
	plain: string;
	/** Вместе с этим не бывает. */
	opposite?: EditorFormat;
}

export const formatViews: Record<EditorFormat, EditorFormatView> = {
	bold: { tag: 'strong', tags: ['STRONG', 'B'], property: 'font-weight', plain: 'normal' },
	italic: { tag: 'em', tags: ['EM', 'I'], property: 'font-style', plain: 'normal' },
	underline: { tag: 'u', tags: ['U'], property: 'text-decoration', plain: '' },
	strikethrough: { tag: 's', tags: ['S', 'STRIKE', 'DEL'], property: 'text-decoration', plain: '' },
	subscript: {
		tag: 'sub',
		tags: ['SUB'],
		property: 'vertical-align',
		plain: '',
		opposite: 'superscript'
	},
	superscript: {
		tag: 'sup',
		tags: ['SUP'],
		property: 'vertical-align',
		plain: '',
		opposite: 'subscript'
	}
};

/** Подчёркивание и зачёркивание лежат в одном свойстве: убираем только своё. */
const dropDecoration = (element: HTMLElement, word: string): void => {
	const { style } = element;
	const rest = (style.textDecorationLine || style.textDecoration).split(' ').filter((part) => part !== word);
	const isOther = rest.some((part) => /^(underline|overline|line-through)$/.test(part));

	if (isOther) {
		style.textDecorationLine = rest.join(' ');
	}
	else {
		style.removeProperty('text-decoration');
	}
};

/** Снимает оформление с этого текста, соседи остаются оформленными. */
export const stripFormat = (root: HTMLElement, text: Text, format: EditorFormat): void => {
	const { tags, property } = formatViews[format];
	const word = format === 'underline' ? 'underline' : 'line-through';

	if (property === 'text-decoration') {
		// линию, проведённую по всему абзацу, внутри него не отменить
		lowerStyle(
			root,
			text,
			(block) => {
				if (readFormat(block, format) !== true) {
					return null;
				}

				dropDecoration(block, word);
				dropEmptyStyle(block);

				return (element) => {
					const { style } = element;
					const own = (style.textDecorationLine || style.textDecoration).split(' ');
					style.textDecorationLine = [...own.filter((part) => part !== word && part !== 'none'), word].join(' ').trim();
				};
			}
		);
	}

	stripInline(
		root,
		text,
		(element) => readFormat(element, format) === true,
		(element) => {
			if (property === 'text-decoration') {
				dropDecoration(element, word);
			}
			else {
				element.style.removeProperty(property);
			}

			if (!isElement(element, ...tags)) {
				return isBareSpan(element);
			}

			dropEmptyStyle(element);

			if (element.attributes.length === 0) {
				return true;
			}

			// у тега есть и другие стили и атрибуты: они переезжают в span
			const span = document.createElement('span');

			for (const { name, value } of [...element.attributes]) {
				span.setAttribute(name, value);
			}

			span.append(...element.childNodes);
			element.replaceChildren(span);

			return true;
		}
	);
};
