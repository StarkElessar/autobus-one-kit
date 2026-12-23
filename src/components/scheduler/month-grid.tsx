import styles from './scheduler.module.scss';

import { useMemo } from 'react';

import { getWeekday } from '#internal/date/date';
import { getDateNames } from '#internal/date/date-names';
import { useLocale } from '#internal/kit-context';
import { getAxisDays } from '#internal/schedule/schedule-axis';

import { DayLink } from './day-link';
import { DayRow } from './day-row';
import { placeInRows, type ShownEvent } from './place-events';
import { type SchedulerGridProps, toList } from './scheduler-grid-types';
import { trackHeadHeight } from './track-head-height';

interface MonthGridProps<T> extends SchedulerGridProps<T> {
	items: ReadonlyArray<ShownEvent<T>>;
	/** Любой день месяца. */
	month: Date;
}

const daysInWeek = 7;

/** Месяц: шесть недель, высота недели зависит от событий. */
export function MonthGrid<T>({
	items,
	month,
	dayAxis,
	today,
	look,
	drag,
	onOpenDay,
	onSlotClick,
	onSlotDoubleClick
}: MonthGridProps<T>) {
	const { weekdays } = getDateNames(useLocale());
	const days = useMemo(() => getAxisDays(dayAxis), [dayAxis]);
	const weeks = useMemo(() => placeInRows(dayAxis, items, daysInWeek), [dayAxis, items]);
	const copies = placeInRows(dayAxis, toList(drag.copy), daysInWeek);

	return (
		<>
			<div ref={trackHeadHeight} data-scheduler-head className={styles.monthHead}>
				{days.slice(0, daysInWeek).map((day) => (
					<div key={day.getTime()} className={styles.weekday}>{weekdays[getWeekday(day)]?.short}</div>
				))}
			</div>
			{weeks.map((pieces, index) => (
				<DayRow
					key={index}
					days={days.slice(index * daysInWeek, (index + 1) * daysInWeek)}
					month={month}
					today={today}
					pieces={pieces}
					copies={copies[index] ?? []}
					look={look}
					drag={drag}
					renderDay={(day) => (
						<DayLink
							onOpen={onOpenDay && (() => {
								onOpenDay(day);
							})}
						>
							{day.getDate()}
						</DayLink>
					)}
					onSlotClick={onSlotClick}
					onSlotDoubleClick={onSlotDoubleClick}
				/>
			))}
		</>
	);
}
