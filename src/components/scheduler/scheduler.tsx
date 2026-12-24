import styles from './scheduler.module.scss';

import { type CSSProperties, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { ScheduleFrame, ScheduleToolbar, useHeldFocus } from '#internal';
import { useTranslate } from '#internal/kit-context';
import { ScheduleHours } from '#internal/schedule/schedule-hours';
import type { EventDates, ScheduleEventLook, ScheduleKey } from '#internal/schedule/schedule-props';
import { useScheduleState } from '#internal/schedule/use-schedule-state';
import { useMergedRef } from '#internal/use-merged-ref';
import { useScrollMark } from '#internal/use-scroll-mark';

import { Agenda } from './agenda';
import { getSchedulerRange } from './get-scheduler-range';
import { MonthGrid } from './month-grid';
import type { SchedulerProps } from './scheduler-types';
import { SchedulerView } from './scheduler-view';
import { TimeGrid } from './time-grid';
import { useSchedulerDrag } from './use-scheduler-drag';
import { useSchedulerLayout } from './use-scheduler-layout';

const allViews = Object.values(SchedulerView);

/** Календарь с событиями: день, недели, месяц и повестка. */
export function Scheduler<T>({
	canMove,
	canResize,
	onEventChange,
	onSlotClick,
	onSlotDoubleClick,
	events,
	getEventKey,
	getStart,
	getEnd,
	getEventTitle,
	getEventColor,
	renderEvent,
	onEventClick,
	onEventDoubleClick,
	date: givenDate,
	defaultDate,
	onDateChange,
	view: givenView,
	defaultView,
	onViewChange,
	views = allViews,
	onRangeChange,
	hours = ScheduleHours.All,
	workDayStart = 6,
	workDayEnd = 21,
	timeZone,
	toolbarStart,
	toolbarEnd,
	loading = false,
	height = 'fill',
	emptyText,
	ref,
	...rest
}: SchedulerProps<T>) {
	const translate = useTranslate();
	const rootRef = useRef<HTMLDivElement>(null);
	const mergedRef = useMergedRef(rootRef, ref);
	const scrollerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useHeldFocus<HTMLDivElement>(loading);
	/** Новое время событий, которые сохраняются. */
	const [pending, setPending] = useState<ReadonlyMap<ScheduleKey, EventDates>>(() => new Map());
	const { now, today, date, view, range, go } = useScheduleState({
		date: givenDate,
		defaultDate,
		onDateChange,
		view: givenView,
		defaultView,
		onViewChange,
		onRangeChange,
		timeZone,
		views,
		fallbackView: SchedulerView.Day,
		getRange: getSchedulerRange
	});
	const { items, short, long, timeAxis, dayAxis } = useSchedulerLayout({
		events,
		getEventKey,
		getStart,
		getEnd,
		timeZone,
		pending,
		range,
		hours,
		workDayStart,
		workDayEnd
	});
	const look = useMemo<ScheduleEventLook<T>>(
		() => ({
			view,
			timeZone,
			getStart,
			getEnd,
			getEventTitle,
			getEventColor,
			renderEvent,
			onEventClick,
			onEventDoubleClick
		}),
		[view, timeZone, getStart, getEnd, getEventTitle, getEventColor, renderEvent, onEventClick, onEventDoubleClick]
	);
	const drag = useSchedulerDrag({
		rootRef,
		scrollerRef,
		items,
		timeAxis,
		dayAxis,
		pending,
		onPendingChange: setPending,
		canMove,
		canResize,
		onEventChange,
		timeZone
	});
	const grid = {
		dayAxis,
		today,
		look,
		drag,
		onOpenDay: views.includes(SchedulerView.Day)
			? (day: Date) => {
				go(day, SchedulerView.Day);
			}
			: undefined,
		onSlotClick,
		onSlotDoubleClick
	};

	const renderContent = () => {
		switch (view) {
			case SchedulerView.Month:
				return <MonthGrid {...grid} items={items} month={date}/>;
			case SchedulerView.Agenda:
				return (
					<Agenda
						items={items}
						dayAxis={dayAxis}
						today={today}
						look={look}
						empty={!loading && (
							<div data-scheduler-empty className={styles.empty}>{emptyText ?? translate('noRecords')}</div>
						)}
					/>
				);
			default:
				return (
					<TimeGrid
						{...grid}
						short={short}
						long={long}
						timeAxis={timeAxis}
						now={now}
						startHour={workDayStart}
					/>
				);
		}
	};

	useLayoutEffect(
		() => {
			// у сетки по часам своя прокрутка, а месяц и повестка читаются с начала
			if (scrollerRef.current && (view === SchedulerView.Month || view === SchedulerView.Agenda)) {
				scrollerRef.current.scrollTop = 0;
			}
		},
		[view, dayAxis.start]
	);

	useScrollMark(scrollerRef);

	return (
		<ScheduleFrame
			{...rest}
			ref={mergedRef}
			data-scheduler
			height={height}
			loading={loading}
			toolbar={(
				<ScheduleToolbar
					date={date}
					today={today}
					view={view}
					views={views}
					start={toolbarStart}
					end={toolbarEnd}
					onGo={go}
				/>
			)}
		>
			<div
				ref={scrollerRef}
				data-scheduler-scroller
				aria-busy={loading || undefined}
				className={styles.scroller}
			>
				<div
					ref={canvasRef}
					inert={loading}
					data-view={view}
					className={styles.canvas}
					style={{ '--scheduler-days': view === SchedulerView.Month ? 7 : dayAxis.days } as CSSProperties}
				>
					{renderContent()}
				</div>
			</div>
		</ScheduleFrame>
	);
}
