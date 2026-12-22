const controlSelector = [
	'input',
	'textarea',
	'select',
	'button',
	'a',
	'label',
	'[contenteditable]',
	'[data-check-control]',
	'[data-tree-toggle]',
	'[role="slider"]',
	'[role="button"]',
	'[role="checkbox"]',
	'[role="switch"]',
	'[role="textbox"]',
	'[role="combobox"]'
].join(', ');

/** Клик или клавиша из стрелки, флажка, поля или кнопки внутри строки обрабатывается самим контролом. */
export function isTreeControl(target: EventTarget | null, item: Element): boolean {
	if (!(target instanceof Element)) {
		return false;
	}

	const control = target.closest(controlSelector);

	return control !== null && control !== item && item.contains(control);
}
