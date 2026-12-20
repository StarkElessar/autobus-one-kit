/** Видимая часть тела по вертикали: между шапкой и итогами. */
export const getBodyBounds = (table: HTMLTableElement, scroller: HTMLElement) => {
	const scrollerRect = scroller.getBoundingClientRect();
	const head = table.tHead?.getBoundingClientRect();
	const foot = table.tFoot?.getBoundingClientRect();

	return {
		top: head ? head.bottom : scrollerRect.top,
		bottom: foot ? foot.top : scrollerRect.top + scroller.clientHeight
	};
};

/**
 * Прокручивает грид так, чтобы содержимое ячейки не закрывали шапка, итоги и закреплённые колонки: браузер о них не знает.
 * По вертикали важно само содержимое: ячейка бывает выше грида, а оно стоит посередине.
 */
export const showInCell = (content: HTMLElement) => {
	const cell = content.closest('td');
	const table = cell?.closest('table');
	const scroller = table?.parentElement;

	if (!cell || !table || !scroller) {
		return;
	}

	const { top, bottom } = getBodyBounds(table, scroller);
	const rect = content.getBoundingClientRect();

	if (rect.top < top) {
		scroller.scrollTop -= top - rect.top;
	}
	else if (rect.bottom > bottom) {
		scroller.scrollTop += Math.min(rect.bottom - bottom, rect.top - top);
	}

	if (!cell.matches('[data-pinned]')) {
		const pinned = [...cell.parentElement?.querySelectorAll(':scope > [data-pinned]') ?? []];
		const left = Math.max(...pinned.map((other) => other.getBoundingClientRect().right));

		scroller.scrollLeft -= Math.max(0, left - cell.getBoundingClientRect().left);
	}
};
