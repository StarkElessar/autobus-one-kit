import styles from './scheduler.module.scss';

import { type ReactNode, useMemo } from 'react';

import { ScheduleEvent } from '#internal';
import { DateUnit, getWeekday, isSame } from '#internal/date/date';
import { getDateNames } from '#internal/date/date-names';
import { formatDate, formatMinutes } from '#internal/date/date-text';
import { useLocale, useNonWorkingDays, useTranslate } from '#internal/kit-context';
import type { ScheduleAxis } from '#internal/schedule/schedule-axis';
import type { ScheduleEventLook } from '#internal/schedule/schedule-props';

import { type AgendaItem, getAgendaDays } from './get-agenda-days';
import type { ShownEvent } from './place-events';
import { trackHeadHeight } from './track-head-height';

interface AgendaProps<T> {
	items: ReadonlyArray<ShownEvent<T>>;
	dayAxis: ScheduleAxis;
	today: Date;
	look: ScheduleEventLook<T>;
	/** Вместо таблицы, когда событий нет. */
	empty: ReactNode;
}

const formatClock = (minutes: number) => formatMinutes(minutes % (24 * 60));

/** Повестка: список событий по дням. */
export function Agenda<T>({ items, dayAxis, today, look, empty }: AgendaProps<T>) {
	const translate = useTranslate();
	const { weekdays } = getDateNames(useLocale());
	const isNonWorkingDay = useNonWorkingDays();
	const days = useMemo(() => getAgendaDays(dayAxis, items), [dayAxis, items]);

	const formatTime = ({ start, end, isWholeDay }: AgendaItem<T>) => {
		if (isWholeDay || (start === null && end === null)) {
			return translate('scheduleAllDay').toLowerCase();
		}

		if (start === null) {
			return translate('scheduleUntil', { time: formatClock(end ?? 0) });
		}

		return end === null
			? translate('scheduleFrom', { time: formatClock(start) })
			: `${formatClock(start)} - ${formatClock(end)}`;
	};

	if (days.length === 0) {
		return empty;
	}

	return (
		<table data-scheduler-agenda className={styles.agenda}>
			<thead ref={trackHeadHeight} data-scheduler-head>
				<tr>
					<th scope='col'>{translate('scheduleDate')}</th>
					<th scope='col'>{translate('scheduleTime')}</th>
					<th scope='col'>{translate('scheduleEvent')}</th>
				</tr>
			</thead>
			{days.map(({ day, items: dayItems }) => (
				<tbody key={day.getTime()}>
					{dayItems.map((agendaItem, index) => {
						const { event, key, dates } = agendaItem.item;

						return (
							<tr key={key} data-scheduler-agenda-row={key}>
								{index === 0 && (
									<th
										scope='rowgroup'
										rowSpan={dayItems.length}
										data-scheduler-agenda-date
										data-today={isSame(day, today, DateUnit.Day) || undefined}
										data-non-working={isNonWorkingDay(day) || undefined}
									>
										{`${weekdays[getWeekday(day)]?.short ?? ''}, ${formatDate(day)}`}
									</th>
								)}
								<td data-scheduler-agenda-time>{formatTime(agendaItem)}</td>
								<td className={styles.agendaEvent}>
									<ScheduleEvent
										data-scheduler-event={key}
										event={event}
										eventKey={key}
										look={look}
										dates={dates}
										isCutStart={false}
										isCutEnd={false}
									/>
								</td>
							</tr>
						);
					})}
				</tbody>
			))}
		</table>
	);
}
