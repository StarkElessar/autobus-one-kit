/** Строка внутри выключенного `<fieldset>`: дерево ведёт себя как выключенное. */
export function isInDisabledFieldset(element: Element): boolean {
	return element.closest('fieldset:disabled') !== null;
}
