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

/** Поле, кнопка или ссылка внутри записи, на которую нажали. */
export function getTargetControl(target: EventTarget | null, item: Element): Element | null {
	const control = target instanceof Element ? target.closest(controlSelector) : null;

	return control && item.contains(control) ? control : null;
}

/** Клик или клавиша из поля, кнопки или ссылки внутри записи обрабатывается самим контролом. */
export const isControlTarget = (target: EventTarget | null, item: Element) => getTargetControl(target, item) !== null;
