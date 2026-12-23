import { type PointerEvent, type RefObject, useLayoutEffect, useRef, useState } from 'react';

import { getTargetControl } from '#internal/is-control-target';
import type { EventSpan } from '#internal/schedule/event-span';
import { isOwnTarget } from '#internal/schedule/is-own-target';
import type { ScheduleAxis } from '#internal/schedule/schedule-axis';
import type { EventDates, ScheduleKey } from '#internal/schedule/schedule-props';
import { useHoldDrag } from '#internal/use-hold-drag';

import { type EventEdge, moveSpan, resizeSpan, toChange } from './event-change';
import type { ShownEvent } from './place-events';
import { getPointerPlace, getVisibleRows, type PointerPlace, type SchedulerArea } from './pointer-place';
import type { SchedulerProps } from './scheduler-types';

interface SchedulerDragOptions<T> extends Pick<SchedulerProps<T>, 'canMove' | 'canResize' | 'onEventChange' | 'timeZone'> {
	rootRef: RefObject<HTMLElement | null>;
	scrollerRef: RefObject<HTMLElement | null>;
	items: ReadonlyArray<ShownEvent<T>>;
	timeAxis: ScheduleAxis;
	dayAxis: ScheduleAxis;
	pending: ReadonlyMap<ScheduleKey, EventDates>;
	onPendingChange: (update: (pending: ReadonlyMap<ScheduleKey, EventDates>) => ReadonlyMap<ScheduleKey, EventDates>) => void;
}

/** Что можно делать с событиями и что с ними делают сейчас. */
export interface SchedulerDrag<T> {
	/** Событие на новом месте. */
	copy: ShownEvent<T> | null;
	area: SchedulerArea | null;
	canMove: (item: ShownEvent<T>) => boolean;
	canResize: (item: ShownEvent<T>) => boolean;
	onPointerDown: (event: PointerEvent<HTMLElement>, item: ShownEvent<T>, area: SchedulerArea) => void;
}

const isPromise = (value: unknown): value is Promise<unknown> =>
	typeof value === 'object' && value !== null && 'then' in value && typeof value.then === 'function';

const isAllowed = <T>(rule: boolean | ((event: T) => boolean) | undefined, event: T) =>
	typeof rule === 'function' ? rule(event) : rule === true;

/** Ссылка внутри события не мешает его тянуть, а кнопка и поле мешают. */
const isGrabTarget = (event: PointerEvent<HTMLElement>) =>
	isOwnTarget(event) || (!event.defaultPrevented && getTargetControl(event.target, event.currentTarget)?.matches('a') === true);

const isSameSpan = (first: EventSpan, second: EventSpan) => first.start === second.start && first.end === second.end;

/** Перенос и растягивание событий. */
export function useSchedulerDrag<T>(options: SchedulerDragOptions<T>): SchedulerDrag<T> {
	const { timeZone, pending } = options;
	const startDrag = useHoldDrag();
	const latestRef = useRef(options);
	const [drag, setDrag] = useState<{ copy: ShownEvent<T>; area: SchedulerArea } | null>(null);

	const isFree = ({ key, dates }: ShownEvent<T>) => dates.start !== null && dates.end !== null && !pending.has(key);
	const canMove = (item: ShownEvent<T>) => isFree(item) && isAllowed(options.canMove, item.event);
	const canResize = (item: ShownEvent<T>) => isFree(item) && isAllowed(options.canResize, item.event);

	const save = (key: ScheduleKey, span: EventSpan, next: EventSpan) => {
		const { items, onEventChange, onPendingChange } = latestRef.current;
		// пока тянули, страница могла перечитать события
		const item = items.find((candidate) => candidate.key === key);

		if (!item?.dates.start || !item.dates.end || !isSameSpan(item.span, span) || isSameSpan(span, next)) {
			return;
		}

		const change = toChange({ start: item.dates.start, end: item.dates.end }, span, next, timeZone);
		const result = onEventChange?.(item.event, change);

		if (isPromise(result)) {
			const done = () => {
				onPendingChange((current) => {
					const rest = new Map(current);

					rest.delete(key);

					return rest;
				});
			};

			onPendingChange((current) => new Map(current).set(key, change));
			void result.then(done, done);
		}
	};

	useLayoutEffect(() => {
		latestRef.current = options;
	});

	return {
		copy: drag?.copy ?? null,
		area: drag?.area ?? null,
		canMove,
		canResize,
		onPointerDown: (event, item, area) => {
			const root = options.rootRef.current;
			const { span, key } = item;
			const isStrip = event.currentTarget.closest('[data-scheduler-strip]') !== null;
			const edge = event.target instanceof Element
				? event.target.closest('[data-scheduler-edge]')?.getAttribute('data-scheduler-edge') as EventEdge | null | undefined
				: null;

			if (
				!root
				|| event.button !== 0
				|| !event.isPrimary
				// событие в недоступной части браузер сам не отключает
				|| event.currentTarget.closest('fieldset:disabled')
				|| !(edge ? canResize(item) : canMove(item) && isGrabTarget(event))
			) {
				return;
			}

			// часы и период берутся свежие: пока тянут, страница могла их сменить
			const getAxis = () => area === 'time' ? latestRef.current.timeAxis : latestRef.current.dayAxis;
			const getPlace = (x: number, y: number) => getPointerPlace(root, area, x, y, getAxis());
			const grabbed = getPlace(event.clientX, event.clientY);

			const getNext = (place: PointerPlace, from: PointerPlace): EventSpan => {
				const { cellMs } = getAxis();

				if (area === 'days') {
					return edge
						? resizeSpan(span, { edge, cell: place.day, cellMs })
						: moveSpan(span, place.day - from.day);
				}

				const [first, last] = getVisibleRows(getAxis());
				const startRow = Math.floor((span.start - from.day) / cellMs);
				const endRow = Math.ceil((Math.max(span.end, span.start + 1) - from.day) / cellMs);
				const rows = Math.round(place.rows - from.rows);

				if (edge) {
					// растягивают внутри дня, на котором взяли
					const row = Math.min(last, Math.max(first, (edge === 'start' ? startRow : endRow - 1) + rows));

					return resizeSpan(span, { edge, cell: from.day + row * cellMs, cellMs });
				}

				// начало не выходит за видимые часы, а если оно и было за ними, на виду остаётся хотя бы строка
				const highest = Math.min(0, startRow >= first ? first - startRow : first + 1 - endRow);
				const lowest = Math.max(0, last - startRow);

				return moveSpan(span, place.day - from.day + Math.min(lowest, Math.max(highest, rows)) * cellMs);
			};

			const show = (x: number, y: number) => {
				const place = getPlace(x, y);

				if (!place || !grabbed) {
					return;
				}

				const next = getNext(place, grabbed);

				setDrag((current) => {
					if (current && isSameSpan(current.copy.span, next)) {
						return current;
					}

					const dates = item.dates.start && item.dates.end
						? toChange({ start: item.dates.start, end: item.dates.end }, span, next, timeZone)
						: item.dates;

					return { copy: { ...item, dates, span: next }, area };
				});
			};

			startDrag(event, {
				isHandle: false,
				getScrollOptions: () => ({
					isSideways: true,
					// полоса и так всегда на месте
					isVertical: !isStrip,
					insetTop: root.querySelector<HTMLElement>('[data-scheduler-head]')?.offsetHeight,
					insetLeft: root.querySelector<HTMLElement>('[data-scheduler-hour]')?.offsetWidth
				}),
				cursor: edge && (area === 'time' ? 'ns-resize' : 'ew-resize') || undefined,
				getScroller: () => options.scrollerRef.current,
				onActivate: show,
				onMove: show,
				onDrop: (x, y) => {
					const { left, right, top, bottom } = root.getBoundingClientRect();
					const place = getPlace(x, y);

					setDrag(null);

					if (place && grabbed && x >= left && x <= right && y >= top && y <= bottom) {
						save(key, span, getNext(place, grabbed));
					}
				},
				onCancel: () => {
					setDrag(null);
				}
			});
		}
	};
}
