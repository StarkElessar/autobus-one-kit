import { useMemo } from 'react';

import { toEventDate, toEventSpan } from '#internal/schedule/event-span';
import { packLanes } from '#internal/schedule/pack-lanes';
import { type CellSpan, createAxis, getSpanCells } from '#internal/schedule/schedule-axis';
import type { ScheduleHours } from '#internal/schedule/schedule-hours';
import type { ScheduleKey, ScheduleProps, ScheduleRange } from '#internal/schedule/schedule-props';
import { ScheduleView } from '#internal/schedule/schedule-view';
import { getVisibleHours } from '#internal/schedule/visible-hours';
import { dayMs, toWallDay } from '#internal/schedule/wall-time';

import type { TimelineProps } from './timeline-types';

/** Событие на своём месте в строке. */
export interface PlacedEvent<T> {
	event: T;
	key: ScheduleKey;
	cells: CellSpan;
	lane: number;
	isCutStart: boolean;
	isCutEnd: boolean;
}

export interface TimelineRowLayout<T> {
	events: ReadonlyArray<PlacedEvent<T>>;
	/** Сколько дорожек занято. */
	lanes: number;
}

interface LayoutOptions<T, R> extends Pick<
	ScheduleProps<T>,
	'events' | 'getEventKey' | 'getStart' | 'getEnd' | 'timeZone'
>, Pick<TimelineProps<T, R>, 'rows' | 'getRowKey' | 'getEventRow'> {
	range: ScheduleRange;
	view: ScheduleView;
	hours: ScheduleHours;
	workDayStart: number;
	workDayEnd: number;
}

/** Ось времени и место каждого события на ней. */
export function useTimelineLayout<T, R>({
	rows,
	getRowKey,
	events,
	getEventKey,
	getStart,
	getEnd,
	getEventRow,
	timeZone,
	range,
	view,
	hours,
	workDayStart,
	workDayEnd
}: LayoutOptions<T, R>) {
	const start = toWallDay(range.start);
	const end = toWallDay(range.end) + dayMs;
	const isMonth = view === ScheduleView.Month;

	const spans = useMemo(
		() => events.map((event) => toEventSpan(toEventDate(getStart(event)), toEventDate(getEnd(event)), timeZone)),
		[events, getStart, getEnd, timeZone]
	);
	const { from, to } = useMemo(
		() => {
			if (isMonth) {
				return { from: 0, to: 24 };
			}

			const rowKeys = new Set<ScheduleKey | null | undefined>(rows.map(getRowKey));
			// события без строки не видно, часов под них не нужно
			const shown = spans.filter((_, index) => {
				const event = events[index];

				return event !== undefined && rowKeys.has(getEventRow(event));
			});

			return getVisibleHours({ hours, workDayStart, workDayEnd, spans: shown, range: { start, end } });
		},
		[isMonth, hours, workDayStart, workDayEnd, events, spans, rows, getRowKey, getEventRow, start, end]
	);
	const axis = useMemo(
		() => createAxis({ start, days: Math.round((end - start) / dayMs), from, to, isDaily: isMonth }),
		[start, end, from, to, isMonth]
	);

	const layouts = useMemo(
		() => {
			const placed = new Map<ScheduleKey, Array<PlacedEvent<T>>>();

			for (const [index, event] of events.entries()) {
				const span = spans[index];
				const cells = span && getSpanCells(axis, span.start, span.end);
				const row = cells && getEventRow(event);

				if (!cells || row === null || row === undefined) {
					continue;
				}

				const inRow = placed.get(row) ?? [];

				placed.set(row, inRow);
				inRow.push({
					event,
					key: getEventKey(event),
					cells,
					lane: 0,
					isCutStart: span.start < start,
					isCutEnd: span.end > end
				});
			}

			return new Map([...placed].map(([row, inRow]): [ScheduleKey, TimelineRowLayout<T>] => {
				// раньше начавшиеся раньше и в разметке: по ней ходит Tab
				inRow.sort((first, second) => first.cells.from - second.cells.from);

				const { lanes, count } = packLanes(inRow.map(({ cells }) => cells));

				return [row, { events: inRow.map((item, index) => ({ ...item, lane: lanes[index] ?? 0 })), lanes: count }];
			}));
		},
		[events, spans, axis, getEventRow, getEventKey, start, end]
	);

	return { axis, layouts };
}
