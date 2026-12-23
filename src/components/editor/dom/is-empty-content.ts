const solidContent = [
	'img:not([data-editor-upload])', 'video', 'audio', 'iframe', 'object', 'embed', 'canvas', 'svg', 'math', 'table', 'hr', 'input',
	'select', 'button', 'textarea'
].join(', ');

/** Нет ни букв, ни картинок, ни другого содержимого. Пробелы и пустой список это тоже пусто. */
export const isEmptyContent = (root: HTMLElement): boolean => (
	/^[\s\u200B\uFEFF]*$/.test(root.textContent) && root.querySelector(solidContent) === null
);
