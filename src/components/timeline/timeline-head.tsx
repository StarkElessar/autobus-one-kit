import styles from './timeline.module.scss';

import type { ReactNode } from 'react';

import { DateUnit, getWeekday, isSame } from '#internal/date/date';
import { getDateNames } from '#internal/date/date-names';
import { formatDate, formatMinutes } from '#internal/date/date-text';
import { useLocale, useNonWorkingDays } from '#internal/kit-context';
import { getAxisDays, getAxisHours, type ScheduleAxis } from '#internal/schedule/schedule-axis';

interface TimelineHeadProps {
	axis: ScheduleAxis;
	today: Date;
	/** Над столбцом строк. */
	title: ReactNode;
}

/** Шапка ленты: дни, под ними часы. */
export function TimelineHead({ axis, today, title }: TimelineHeadProps) {
	const { weekdays } = getDateNames(useLocale());
	const isNonWorkingDay = useNonWorkingDays();

	return (
		<div className={styles.head}>
			<div data-timeline-corner className={styles.corner}>{title}</div>
			<div className={styles.days}>
				{getAxisDays(axis).map((day) => {
					const weekday = weekdays[getWeekday(day)]?.short;

					return (
						<div
							key={day.getTime()}
							className={styles.day}
							data-today={isSame(day, today, DateUnit.Day) || undefined}
							data-non-working={isNonWorkingDay(day) || undefined}
						>
							{axis.isDaily
								? (
									<div data-timeline-column className={styles.monthDay}>
										<span>{weekday}</span>
										<span data-timeline-label>{day.getDate()}</span>
									</div>
								)
								: (
									<>
										<div className={styles.date}>
											<span data-timeline-date className={styles.dateText}>
												{`${weekday ?? ''}, ${formatDate(day)}`}
											</span>
										</div>
										<div className={styles.hours}>
											{getAxisHours(axis).map((hour) => (
												<div key={hour} data-timeline-column className={styles.hour}>
													<span data-timeline-label className={styles.hourText}>{formatMinutes(hour * 60)}</span>
												</div>
											))}
										</div>
									</>
								)}
						</div>
					);
				})}
			</div>
		</div>
	);
}
