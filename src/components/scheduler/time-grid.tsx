import styles from './scheduler.module.scss';

import { type CSSProperties, type MouseEvent, useMemo, useRef } from 'react';

import { DateUnit, getWeekday, isSame } from '#internal/date/date';
import { getDateNames } from '#internal/date/date-names';
import { formatDate, formatMinutes } from '#internal/date/date-text';
import { useLocale, useNonWorkingDays, useTranslate } from '#internal/kit-context';
import { isOwnTarget } from '#internal/schedule/is-own-target';
import { getAxisDays, getAxisHours, getAxisPosition, getCellStart, type ScheduleAxis } from '#internal/schedule/schedule-axis';
import { fromWallTime, toWallTime } from '#internal/schedule/wall-time';

import { getDayKey } from './day-key';
import { DayLink } from './day-link';
import { DayRow } from './day-row';
import { type EventPiece, placeInColumns, placeInRows, type ShownEvent } from './place-events';
import { SchedulerEventPiece } from './scheduler-event-piece';
import { type SchedulerGridProps, toList } from './scheduler-grid-types';
import type { SchedulerProps } from './scheduler-types';
import { trackHeadHeight } from './track-head-height';
import { useGridScroll } from './use-grid-scroll';

interface TimeGridProps<T> extends SchedulerGridProps<T> {
	/** События короче суток. */
	short: ReadonlyArray<ShownEvent<T>>;
	/** События от суток, для полосы. */
	long: ReadonlyArray<ShownEvent<T>>;
	timeAxis: ScheduleAxis;
	now: Date;
	/** Час, с которого сетка открывается. */
	startHour: number;
}

/** День и недели: столбец это день, строка полчаса. */
export function TimeGrid<T>({
	short,
	long,
	timeAxis,
	dayAxis,
	now,
	today,
	startHour,
	look,
	drag,
	onOpenDay,
	onSlotClick,
	onSlotDoubleClick
}: TimeGridProps<T>) {
	const translate = useTranslate();
	const { weekdays } = getDateNames(useLocale());
	const isNonWorkingDay = useNonWorkingDays();
	const gridRef = useRef<HTMLDivElement>(null);
	const { cellsInDay } = timeAxis;
	const days = useMemo(() => getAxisDays(dayAxis), [dayAxis]);
	const columns = useMemo(() => placeInColumns(timeAxis, short), [timeAxis, short]);
	const [strip] = useMemo(() => placeInRows(dayAxis, long, dayAxis.days), [dayAxis, long]);
	const copies = placeInColumns(timeAxis, toList(drag.area === 'time' ? drag.copy : null));
	const [stripCopies] = placeInRows(dayAxis, toList(drag.area === 'days' ? drag.copy : null), dayAxis.days);
	const nowPosition = getAxisPosition(timeAxis, toWallTime(now, look.timeZone));

	/** Нажатие на пустое место столбца. На событии срабатывает само событие. */
	const handleSlot = (day: number, nativeEvent: MouseEvent<HTMLElement>, onSlot: SchedulerProps<T>['onSlotClick']) => {
		if (!onSlot || !isOwnTarget(nativeEvent) || (nativeEvent.target as Element).closest('[data-scheduler-event]')) {
			return;
		}

		const { top, height } = nativeEvent.currentTarget.getBoundingClientRect();
		const row = Math.min(cellsInDay - 1, Math.max(0, Math.floor((nativeEvent.clientY - top) / height * cellsInDay)));
		const start = fromWallTime(getCellStart(timeAxis, day * cellsInDay + row), look.timeZone);

		onSlot({ start, end: new Date(start.getTime() + timeAxis.cellMs) }, nativeEvent);
	};

	const getPlace = ({ cells: { from, to }, lane, lanes }: EventPiece<T>): CSSProperties => ({
		insetBlockStart: `${String(from / cellsInDay * 100)}%`,
		insetBlockEnd: `${String(100 - to / cellsInDay * 100)}%`,
		insetInlineStart: `${String(lane / lanes * 100)}%`,
		insetInlineEnd: `${String(100 - (lane + 1) / lanes * 100)}%`
	});

	useGridScroll({ gridRef, axis: timeAxis, startHour });

	return (
		<>
			<div ref={trackHeadHeight} data-scheduler-head className={styles.head}>
				<div className={styles.corner}/>
				<div className={styles.dayHeads}>
					{days.map((day) => (
						<div
							key={day.getTime()}
							data-scheduler-day-head={getDayKey(day)}
							data-today={isSame(day, today, DateUnit.Day) || undefined}
							data-non-working={isNonWorkingDay(day) || undefined}
							className={styles.dayHead}
						>
							<DayLink
								onOpen={onOpenDay && (() => {
									onOpenDay(day);
								})}
							>
								{`${weekdays[getWeekday(day)]?.short ?? ''}, ${formatDate(day).slice(0, 5)}`}
							</DayLink>
						</div>
					))}
				</div>
				{long.length > 0 && strip && strip.length > 0 && (
					<>
						<div className={styles.corner}>{translate('scheduleAllDay')}</div>
						<DayRow
							days={days}
							today={today}
							pieces={strip}
							copies={stripCopies ?? []}
							look={look}
							drag={drag}
							onSlotClick={onSlotClick}
							onSlotDoubleClick={onSlotDoubleClick}
						/>
					</>
				)}
			</div>
			<div ref={gridRef} className={styles.grid} style={{ '--scheduler-rows': cellsInDay } as CSSProperties}>
				<div className={styles.hours}>
					{getAxisHours(timeAxis).map((hour) => (
						<div key={hour} data-scheduler-hour className={styles.hour}>{formatMinutes(hour * 60)}</div>
					))}
				</div>
				<div data-scheduler-days className={styles.days}>
					<div aria-hidden className={styles.lines}>
						{getAxisHours(timeAxis).map((hour) => <div key={hour} className={styles.line}/>)}
					</div>
					{days.map((day, index) => {
						const isToday = isSame(day, today, DateUnit.Day);

						return (
							<div
								key={day.getTime()}
								data-scheduler-day={getDayKey(day)}
								data-today={isToday || undefined}
								className={styles.day}
								onClick={(nativeEvent) => {
									handleSlot(index, nativeEvent, onSlotClick);
								}}
								onDoubleClick={(nativeEvent) => {
									handleSlot(index, nativeEvent, onSlotDoubleClick);
								}}
							>
								{columns[index]?.map((piece) => (
									<SchedulerEventPiece
										key={piece.id}
										piece={piece}
										area='time'
										look={look}
										drag={drag}
										style={getPlace(piece)}
									/>
								))}
								{copies[index]?.map((piece) => (
									<SchedulerEventPiece
										key={`copy:${piece.id}`}
										isCopy
										piece={piece}
										area='time'
										look={look}
										drag={drag}
										style={getPlace(piece)}
									/>
								))}
								{isToday && nowPosition !== null && (
									<div
										aria-hidden
										data-scheduler-now
										className={styles.now}
										style={{ insetBlockStart: `${String(nowPosition % cellsInDay / cellsInDay * 100)}%` }}
									/>
								)}
							</div>
						);
					})}
				</div>
			</div>
		</>
	);
}
