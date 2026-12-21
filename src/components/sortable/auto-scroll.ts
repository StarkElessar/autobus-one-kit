/** Край, у которого начинается автопрокрутка. */
const edge = 40;
/** Больше этого за кадр не прокручивается. */
const maxStep = 16;

const isScrollable = (element: HTMLElement) => {
	const { overflowY } = getComputedStyle(element);

	return (overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight;
};

const scrollStep = (distance: number) => maxStep * Math.min(1, Math.max(0, 1 - distance / edge));

const scrollElement = (element: HTMLElement, x: number, y: number): boolean => {
	if (!isScrollable(element)) {
		return false;
	}

	const rect = element.getBoundingClientRect();

	if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
		return false;
	}

	const fromTop = y - rect.top;
	const fromBottom = rect.bottom - y;
	let step = 0;

	if (fromTop < edge && fromTop <= fromBottom) {
		step = -scrollStep(fromTop);
	}
	else if (fromBottom < edge) {
		step = scrollStep(fromBottom);
	}

	if (!step) {
		return false;
	}

	element.scrollTop += step;

	return true;
};

/** Прокручивает корень списка под указателем, его предков и окно, когда указатель стоит у края. */
export function autoScrollAt(root: HTMLElement, x: number, y: number): boolean {
	let scrolled = false;
	let element: HTMLElement | null = root;

	while (element && element !== document.body && element !== document.documentElement) {
		if (scrollElement(element, x, y)) {
			scrolled = true;
		}

		element = element.parentElement;
	}

	const width = document.documentElement.clientWidth;
	const height = document.documentElement.clientHeight;

	if (x >= 0 && x <= width && y >= 0 && y <= height) {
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
