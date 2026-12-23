import styles from './scheduler.module.scss';

import type { CSSProperties } from 'react';

import { ScheduleEvent } from '#internal';
import type { ScheduleEventLook } from '#internal/schedule/schedule-props';

import type { EventPiece } from './place-events';
import type { SchedulerArea } from './pointer-place';
import type { SchedulerDrag } from './use-scheduler-drag';

interface SchedulerEventPieceProps<T> {
	piece: EventPiece<T>;
	area: SchedulerArea;
	look: ScheduleEventLook<T>;
	drag: SchedulerDrag<T>;
	/** Копия на новом месте. */
	isCopy?: boolean | undefined;
	style: CSSProperties;
}

/** Кусок события в сетке или в строке дней. */
export function SchedulerEventPiece<T>({
	piece,
	area,
	look,
	drag,
	isCopy = false,
	style
}: SchedulerEventPieceProps<T>) {
	const { item, isCutStart, isCutEnd } = piece;
	const isResizable = !isCopy && drag.canResize(item);

	return (
		<ScheduleEvent
			event={item.event}
			eventKey={item.key}
			look={look}
			dates={item.dates}
			isCutStart={isCutStart}
			isCutEnd={isCutEnd}
			isVertical={area === 'time'}
			style={style}
			data-area={area}
			data-short={(area === 'time' && piece.cells.to - piece.cells.from === 1) || undefined}
			{...isCopy
				? { 'data-scheduler-copy': item.key, 'inert': true }
				: {
					'data-scheduler-event': item.key,
					'data-dragging': drag.copy?.key === item.key || undefined,
					'data-movable': drag.canMove(item) || undefined,
					'onPointerDown': (event) => {
						drag.onPointerDown(event, item, area);
					}
				}}
			handles={isResizable && (
				<>
					{!isCutStart && <span aria-hidden data-scheduler-edge='start' className={styles.edge}/>}
					{!isCutEnd && <span aria-hidden data-scheduler-edge='end' className={styles.edge}/>}
				</>
			)}
		/>
	);
}
