/** Край, у которого начинается автопрокрутка. */
const edge = 40;
/** Больше этого за кадр не прокручивается. */
const maxStep = 16;

const isScrollable = (overflow: string, size: number, visible: number) =>
	(overflow === 'auto' || overflow === 'scroll') && size > visible;

const scrollStep = (distance: number) => maxStep * Math.min(1, Math.max(0, 1 - distance / edge));

/** Шаг прокрутки: у начала назад, у конца вперёд, в середине 0. */
const getStep = (fromStart: number, fromEnd: number) => {
	if (fromStart < edge && fromStart <= fromEnd) {
		return -scrollStep(fromStart);
	}

	return fromEnd < edge ? scrollStep(fromEnd) : 0;
};

export interface AutoScrollOptions {
	/** Прокручивать вбок. @default false */
	isSideways?: boolean | undefined;
	/** Прокручивать вверх и вниз. @default true */
	isVertical?: boolean | undefined;
	/** Закреплённые шапка и столбец у самого элемента: край считается от них. */
	insetTop?: number | undefined;
	insetLeft?: number | undefined;
}

const scrollElement = (
	element: HTMLElement,
	x: number,
	y: number,
	{ isSideways = false, isVertical = true, insetTop = 0, insetLeft = 0 }: AutoScrollOptions
): boolean => {
	const { overflowX, overflowY } = getComputedStyle(element);
	const canScrollY = isVertical && isScrollable(overflowY, element.scrollHeight, element.clientHeight);
	const canScrollX = isSideways && isScrollable(overflowX, element.scrollWidth, element.clientWidth);

	if (!canScrollX && !canScrollY) {
		return false;
	}

	const rect = element.getBoundingClientRect();

	if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
		return false;
	}

	const stepX = canScrollX ? getStep(x - rect.left - insetLeft, rect.right - x) : 0;
	const stepY = canScrollY ? getStep(y - rect.top - insetTop, rect.bottom - y) : 0;

	if (!stepX && !stepY) {
		return false;
	}

	element.scrollLeft += stepX;
	element.scrollTop += stepY;

	return true;
};

/** Прокручивает элемент под указателем, его предков и окно, когда указатель стоит у края. */
export function autoScrollAt(root: HTMLElement, x: number, y: number, options: AutoScrollOptions = {}): boolean {
	const { isSideways, isVertical = true } = options;
	let scrolled = false;
	let element: HTMLElement | null = root;

	while (element && element !== document.body && element !== document.documentElement) {
		if (scrollElement(element, x, y, element === root ? options : { isSideways, isVertical })) {
			scrolled = true;
		}

		element = element.parentElement;
	}

	const width = document.documentElement.clientWidth;
	const height = document.documentElement.clientHeight;

	if (isVertical && x >= 0 && x <= width && y >= 0 && y <= height) {
		if (y < edge) {
			window.scrollBy(0, -scrollStep(y));
			scrolled = true;
		}
		else if (height - y < edge) {
			window.scrollBy(0, scrollStep(height - y));
			scrolled = true;
		}
	}

	return scrolled;
}
