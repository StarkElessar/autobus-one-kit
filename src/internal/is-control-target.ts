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
