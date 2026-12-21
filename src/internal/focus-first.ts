/**
 * Скрытый и недоступный контрол фокус не примет, тогда очередь следующего. В группе вариантов первыми идут выбранные.
 * `data-affix` стоит на кнопке внутри рамки поля: подпись ведёт в само поле.
 */
export const focusFirst = (place: Element | null | undefined) => {
	const controls = [...place?.querySelectorAll<HTMLElement>('input, textarea, button:not([data-affix])') ?? []];
	const findSelected = (control: Element) => {
		const group = control.matches('[type="radio"], [aria-pressed]') ? control.closest('[role="radiogroup"], [role="group"]') : null;

		return group?.querySelectorAll<HTMLElement>('[type="radio"]:checked, [aria-pressed="true"]') ?? [];
	};

	for (const control of controls.flatMap((item) => [...findSelected(item), item])) {
		control.focus();

		if (document.activeElement === control) {
			return;
		}
	}
};
