export type EditorFormat = 'bold' | 'italic' | 'underline';
export type EditorListKind = 'ul' | 'ol';
export type EditorColor = 'color' | 'background-color';

/** Строка внутри блока: соседние строчные узлы между переносами и блоками. */
export interface EditorLine {
	container: HTMLElement;
	nodes: ChildNode[];
	/** Перенос, которым строка кончается. */
	end: HTMLBRElement | null;
}

/** Символ нулевой ширины: место для текста, которого ещё нет. Наружу не попадает. */
export const caretMark = '\uFEFF';
