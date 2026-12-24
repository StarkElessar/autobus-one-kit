import { type RefObject, useLayoutEffect } from 'react';

/** Ставит области `data-scrolls`, пока её содержимое (первый потомок) выше неё. CSS сам этого не узнаёт. */
export function useScrollMark(scrollerRef: RefObject<HTMLElement | null>) {
	useLayoutEffect(
		() => {
			const scroller = scrollerRef.current;
			const content = scroller?.firstElementChild;

			if (!scroller || !content) {
				return;
			}

			const observer = new ResizeObserver(() => {
				scroller.toggleAttribute('data-scrolls', scroller.scrollHeight > scroller.clientHeight);
			});

			observer.observe(scroller);
			observer.observe(content);

			return () => {
				observer.disconnect();
			};
		},
		[scrollerRef]
	);
}
