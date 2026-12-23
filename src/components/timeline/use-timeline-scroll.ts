import { type RefObject, useCallback, useLayoutEffect, useRef } from 'react';

import { countCells, getCellStart, type ScheduleAxis } from '#internal/schedule/schedule-axis';

interface TimelineScrollOptions {
	scrollerRef: RefObject<HTMLDivElement | null>;
	axis: ScheduleAxis;
	/** Ячейка, с которой лента открывается. */
	startCell: number;
	columnWidth: number;
}

/** Ширина дорожек без столбца строк. */
const getTrackWidth = (scroller: HTMLElement) =>
	scroller.scrollWidth - (scroller.querySelector('[data-timeline-corner]')?.getBoundingClientRect().width ?? 0);

/** Держит время у левого края: новый период открывает с начала. Возвращает переход к нему. */
export function useTimelineScroll({
	scrollerRef,
	axis,
	startCell,
	columnWidth
}: TimelineScrollOptions) {
	const latestRef = useRef({ axis, startCell });
	/** Время у левого края. */
	const leftRef = useRef(axis.start);
	/** Лента спрятана, прокрутить её пока нельзя. */
	const isWaitingRef = useRef(false);

	const showLeft = useCallback(
		() => {
			const scroller = scrollerRef.current;
			const { axis: latestAxis } = latestRef.current;

			if (scroller) {
				isWaitingRef.current = scroller.clientWidth === 0;
				scroller.scrollLeft = countCells(latestAxis, leftRef.current) / latestAxis.cells * getTrackWidth(scroller);
			}
		},
		[scrollerRef]
	);

	const scrollToStart = useCallback(
		() => {
			leftRef.current = getCellStart(latestRef.current.axis, latestRef.current.startCell);
			showLeft();
		},
		[showLeft]
	);

	useLayoutEffect(() => {
		latestRef.current = { axis, startCell };
	});

	useLayoutEffect(showLeft, [showLeft, columnWidth, axis.from, axis.to]);

	useLayoutEffect(scrollToStart, [scrollToStart, axis.start, axis.days, axis.isDaily]);

	useLayoutEffect(
		() => {
			const scroller = scrollerRef.current;

			if (!scroller) {
				return;
			}

			const observer = new ResizeObserver(() => {
				if (isWaitingRef.current) {
					showLeft();
				}
			});
			const handleScroll = () => {
				const width = getTrackWidth(scroller);
				const { axis: latestAxis } = latestRef.current;

				if (width > 0) {
					leftRef.current = getCellStart(latestAxis, scroller.scrollLeft / width * latestAxis.cells);
				}
			};

			observer.observe(scroller);
			scroller.addEventListener('scroll', handleScroll, { passive: true });

			return () => {
				observer.disconnect();
				scroller.removeEventListener('scroll', handleScroll);
			};
		},
		[scrollerRef, showLeft]
	);

	return scrollToStart;
}
