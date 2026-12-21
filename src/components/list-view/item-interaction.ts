const controlSelector = [
	'input',
	'textarea',
	'select',
	'button',
	'a',
	'label',
	'[contenteditable]',
	'[data-check-control]',
	'[role="slider"]',
	'[role="button"]',
	'[role="checkbox"]',
	'[role="switch"]',
	'[role="textbox"]',
	'[role="combobox"]'
].join(', ');

/** Клик или клавиша из поля, кнопки или ссылки внутри записи обрабатывается самим контролом. */
export function isControlTarget(target: EventTarget | null, item: Element) {
	if (!(target instanceof Element)) {
		return false;
	}

	const control = target.closest(controlSelector);

	return control !== null && item.contains(control);
}

/** Номер записи, к которой ведёт клавиша. `null`: клавиша не наша или запись уже крайняя. */
export function getNavigationIndex(key: string, index: number, count: number): number | null {
	switch (key) {
		case 'ArrowUp':
		case 'ArrowLeft':
			return index > 0 ? index - 1 : null;
		case 'ArrowDown':
		case 'ArrowRight':
			return index < count - 1 ? index + 1 : null;
		case 'Home':
			return index > 0 ? 0 : null;
		case 'End':
			return index < count - 1 ? count - 1 : null;
		default:
			return null;
	}
}
