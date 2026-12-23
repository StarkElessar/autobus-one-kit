import { type RefObject, useCallback, useLayoutEffect, useRef } from 'react';

import type { ScheduleAxis } from '#internal/schedule/schedule-axis';

import { getScroller } from './get-scroller';

interface GridScrollOptions {
	/** Элемент внутри области прокрутки. */
	gridRef: RefObject<HTMLElement | null>;
	axis: ScheduleAxis;
	/** Час, с которого сетка открывается. */
	startHour: number;
}

const getGridHeight = (scroller: HTMLElement) =>
	scroller.querySelector('[data-scheduler-days]')?.getBoundingClientRect().height ?? 0;

/** Держит время у верхнего края: при открытии начало рабочих часов, дальше то, на котором остановился человек. */
export function useGridScroll({ gridRef, axis, startHour }: GridScrollOptions) {
	const { from, to } = axis;
	const latestRef = useRef({ from, to });
	/** Час у верхнего края, с долями. */
	const topRef = useRef(startHour);
	/** Сетка спрятана, прокрутить её пока нельзя. */
	const isWaitingRef = useRef(false);

	const showTop = useCallback(
		() => {
			const scroller = getScroller(gridRef);
			const { from: first, to: last } = latestRef.current;

			if (scroller) {
				isWaitingRef.current = scroller.clientHeight === 0;
				scroller.scrollTop = (topRef.current - first) / (last - first) * getGridHeight(scroller);
			}
		},
		[gridRef]
	);

	useLayoutEffect(
		() => {
			latestRef.current = { from, to };
			showTop();
		},
		[showTop, from, to]
	);

	useLayoutEffect(
		() => {
			const scroller = getScroller(gridRef);

			if (!scroller) {
				return;
			}

			const observer = new ResizeObserver(() => {
				if (isWaitingRef.current) {
					showTop();
				}
			});
			const handleScroll = () => {
				const height = getGridHeight(scroller);
				const { from: first, to: last } = latestRef.current;

				if (height > 0) {
					topRef.current = first + scroller.scrollTop / height * (last - first);
				}
			};

			observer.observe(scroller);
			scroller.addEventListener('scroll', handleScroll, { passive: true });

			return () => {
				observer.disconnect();
				scroller.removeEventListener('scroll', handleScroll);
			};
		},
		[gridRef, showTop]
	);
}
