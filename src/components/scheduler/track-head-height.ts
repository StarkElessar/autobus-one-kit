/**
 * Для `ref` закреплённой шапки: пишет в область прокрутки высоту шапки и видимой части. Событие с фокусом и текст
 * длинного события не должны прятаться под шапку, а полоса длинных событий не должна закрыть сетку.
 */
export function trackHeadHeight(head: HTMLElement | null) {
	const scroller = head?.closest<HTMLElement>('[data-scheduler-scroller]');

	if (!head || !scroller) {
		return;
	}

	const update = () => {
		scroller.style.setProperty('--scheduler-head-height', `${String(head.offsetHeight)}px`);
		scroller.style.setProperty('--scheduler-view-height', `${String(scroller.clientHeight)}px`);
	};
	const observer = new ResizeObserver(update);

	update();
	observer.observe(head);
	observer.observe(scroller);

	return () => {
		observer.disconnect();
	};
}
