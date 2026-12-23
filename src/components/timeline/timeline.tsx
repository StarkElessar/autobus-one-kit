import styles from './timeline.module.scss';

import { useVirtualizer } from '@tanstack/react-virtual';
import cn from 'classnames';
import { type CSSProperties, useLayoutEffect, useMemo, useRef } from 'react';

import { ScheduleToolbar, useHeldFocus } from '#internal';
import { DateUnit, isSame } from '#internal/date/date';
import { useTranslate } from '#internal/kit-context';
import { ScheduleHours } from '#internal/schedule/schedule-hours';
import type { ScheduleEventLook } from '#internal/schedule/schedule-props';
import { ScheduleView } from '#internal/schedule/schedule-view';
import { useScheduleState } from '#internal/schedule/use-schedule-state';
import { hourMs, toWallTime } from '#internal/schedule/wall-time';

import { getAxisPosition } from './timeline-axis';
import { getAxisDays, TimelineHead } from './timeline-head';
import { TimelineLines } from './timeline-lines';
import { TimelineRow } from './timeline-row';
import type { TimelineProps } from './timeline-types';
import { useTimelineLayout } from './use-timeline-layout';
import { useTimelineScroll } from './use-timeline-scroll';

const allViews = Object.values(ScheduleView);
/** Промежуток между дорожками и линия под строкой: для расчёта высоты до измерения. */
const laneGap = 2;
const rowBorder = 1;

/** Лента занятости: слева строки, вправо идёт время. Рисует только видимые строки. */
export function Timeline<T, R>({
	rows,
	getRowKey,
	renderRow,
	getEventRow,
	getRowGroup,
	rowsTitle,
	eventHeight = 40,
	columnWidth = 60,
	rowHeaderWidth = 200,
	height = 'fill',
	emptyText,
	footer,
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
	className,
	style,
	...rest
}: TimelineProps<T, R>) {
	const translate = useTranslate();
	const scrollerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useHeldFocus<HTMLDivElement>(loading);
	const { now, today, date, view, range, go } = useScheduleState({
		date: givenDate,
		defaultDate,
		onDateChange,
		view: givenView,
		defaultView,
		onViewChange,
		onRangeChange,
		timeZone,
		views
	});
	const { axis, layouts } = useTimelineLayout({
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
	const nowPosition = axis.isMonth ? null : getAxisPosition(axis, toWallTime(now, timeZone));
	const todayIndex = Math.max(0, getAxisDays(axis).findIndex((day) => isSame(day, today, DateUnit.Day)));
	const isWholeDay = !axis.isMonth && axis.from === 0 && axis.to === 24;
	const startCell = todayIndex * axis.cellsInDay + (isWholeDay ? workDayStart * hourMs / axis.cellMs : 0);

	const estimateHeight = (index: number) => {
		const row = rows[index];
		const lanes = row === undefined ? 1 : Math.max(1, layouts.get(getRowKey(row))?.lanes ?? 0);

		return lanes * (eventHeight + laneGap) + laneGap + rowBorder;
	};

	// eslint-disable-next-line react-hooks/incompatible-library -- правило для React Compiler, кит собирается без него
	const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
		count: rows.length,
		getScrollElement: () => scrollerRef.current,
		estimateSize: estimateHeight,
		getItemKey: (index) => {
			const row = rows[index];

			return row === undefined ? index : getRowKey(row);
		},
		measureElement: (element, _entry, { measurementsCache }) => {
			const index = Number(element.dataset['index']);

			// у спрятанной ленты высоты нулевые, поэтому остаются прежние
			return element.getBoundingClientRect().height || (measurementsCache[index]?.size ?? estimateHeight(index));
		},
		overscan: 5
	});
	const items = virtualizer.getVirtualItems();
	const before = items[0]?.start ?? 0;
	const after = virtualizer.getTotalSize() - (items[items.length - 1]?.end ?? 0);

	const scrollToStart = useTimelineScroll({
		scrollerRef,
		axis,
		startCell,
		columnWidth
	});

	useLayoutEffect(
		() => {
			// высоты спрятанных строк посчитаны для прежней высоты события
			virtualizer.measure();

			for (const element of scrollerRef.current?.querySelectorAll<HTMLDivElement>('[data-timeline-row]') ?? []) {
				virtualizer.measureElement(element);
			}
		},
		[virtualizer, eventHeight]
	);

	return (
		<div
			role='group'
			{...rest}
			data-timeline
			className={cn(styles.root, className)}
			data-height={height === 'fill' ? height : undefined}
			style={height === 'fill' ? style : { blockSize: height, ...style }}
		>
			<ScheduleToolbar
				date={date}
				today={today}
				view={view}
				views={views}
				start={toolbarStart}
				end={toolbarEnd}
				onGo={(nextDate, nextView) => {
					go(nextDate, nextView);

					// период прежний, но от сегодняшнего дня могли уйти прокруткой
					if (isSame(nextDate, today, DateUnit.Day)) {
						scrollToStart();
					}
				}}
			/>
			<div className={styles.body}>
				<div
					ref={scrollerRef}
					data-timeline-scroller
					aria-busy={loading || undefined}
					className={styles.scroller}
					style={{
						'--timeline-row-header': `${String(rowHeaderWidth)}px`,
						'--timeline-gap': `${String(laneGap)}px`,
						'--timeline-event-height': `${String(eventHeight)}px`,
						'--timeline-columns-width': `${String(columnWidth * axis.days * (axis.isMonth ? 1 : axis.to - axis.from))}px`
					} as CSSProperties}
				>
					<div ref={canvasRef} inert={loading} className={styles.canvas}>
						<TimelineHead axis={axis} today={today} title={rowsTitle}/>
						<div className={styles.rows}>
							{rows.length > 0 && <TimelineLines axis={axis}/>}
							<div style={{ blockSize: before }}/>
							{items.map(({ index, key }) => {
								const row = rows[index];
								const previous = rows[index - 1];

								return row !== undefined && (
									<TimelineRow
										key={key}
										ref={virtualizer.measureElement}
										index={index}
										row={row}
										rowKey={getRowKey(row)}
										isGroupStart={previous !== undefined && getRowGroup?.(previous) !== getRowGroup?.(row)}
										axis={axis}
										layout={layouts.get(getRowKey(row))}
										look={look}
										renderRow={renderRow}
										onSlotClick={onSlotClick}
										onSlotDoubleClick={onSlotDoubleClick}
									/>
								);
							})}
							<div style={{ blockSize: after }}/>
							{rows.length === 0 && !loading && (
								<div data-timeline-empty className={styles.empty}>{emptyText ?? translate('noRecords')}</div>
							)}
							{nowPosition !== null && (
								<div aria-hidden className={styles.nowLayer}>
									<div
										data-timeline-now
										className={styles.now}
										style={{ insetInlineStart: `${String(nowPosition / axis.cells * 100)}%` }}
									/>
								</div>
							)}
						</div>
					</div>
				</div>
				{loading && (
					<div className={styles.veil}>
						<span role='status' aria-label={translate('loading')} className={styles.loader}/>
					</div>
				)}
			</div>
			{footer !== null && (
				<div data-timeline-footer className={styles.footer}>
					{footer ?? translate('timelineRows', { count: String(rows.length) })}
				</div>
			)}
		</div>
	);
}
