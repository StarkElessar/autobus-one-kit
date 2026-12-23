import styles from './timeline.module.scss';

import { memo } from 'react';

import type { TimelineAxis } from './timeline-axis';
import { getAxisDays, getAxisHours } from './timeline-head';

interface TimelineLinesProps {
	axis: TimelineAxis;
}

/** Линии столбцов, одни на все строки. */
export const TimelineLines = memo(({ axis }: TimelineLinesProps) => (
	<div aria-hidden className={styles.lines}>
		{getAxisDays(axis).map((day) => (
			<div key={day.getTime()} className={styles.lineDay}>
				{!axis.isMonth && getAxisHours(axis).map((hour) => <div key={hour} className={styles.line}/>)}
			</div>
		))}
	</div>
));
