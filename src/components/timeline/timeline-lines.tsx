import styles from './timeline.module.scss';

import { memo } from 'react';

import { getAxisDays, getAxisHours, type ScheduleAxis } from '#internal/schedule/schedule-axis';

interface TimelineLinesProps {
	axis: ScheduleAxis;
}

/** Линии столбцов, одни на все строки. */
export const TimelineLines = memo(({ axis }: TimelineLinesProps) => (
	<div aria-hidden className={styles.lines}>
		{getAxisDays(axis).map((day) => (
			<div key={day.getTime()} className={styles.lineDay}>
				{!axis.isDaily && getAxisHours(axis).map((hour) => <div key={hour} className={styles.line}/>)}
			</div>
		))}
	</div>
));
