export type EditorFormat = 'bold' | 'italic' | 'underline' | 'strikethrough' | 'subscript' | 'superscript';
export type EditorListKind = 'ul' | 'ol';
export type EditorColor = 'color' | 'background-color';
export type EditorTextStyle = EditorColor | 'font-family' | 'font-size';
export type EditorAlign = 'left' | 'center' | 'right' | 'justify';
export type EditorBlockFormat = 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'blockquote';

/** Строка внутри блока: соседние строчные узлы между переносами и блоками. */
export interface EditorLine {
	container: HTMLElement;
	nodes: ChildNode[];
	/** Перенос, которым строка кончается. */
	end: HTMLBRElement | null;
}

/** Символ нулевой ширины: место для текста, которого ещё нет. Наружу не попадает. */
export const caretMark = '\uFEFF';
