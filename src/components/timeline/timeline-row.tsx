import styles from './timeline.module.scss';

import { type CSSProperties, memo, type MouseEvent, type Ref } from 'react';

import { ScheduleEvent } from '#internal';
import { isOwnTarget } from '#internal/schedule/is-own-target';
import { getCellStart, type ScheduleAxis } from '#internal/schedule/schedule-axis';
import type { ScheduleEventLook, ScheduleKey } from '#internal/schedule/schedule-props';
import { fromWallTime } from '#internal/schedule/wall-time';

import type { TimelineProps } from './timeline-types';
import type { TimelineView } from './timeline-view';
import type { TimelineRowLayout } from './use-timeline-layout';

interface TimelineRowProps<T, R> extends Pick<TimelineProps<T, R>, 'renderRow' | 'onSlotClick' | 'onSlotDoubleClick'> {
	ref: Ref<HTMLDivElement>;
	index: number;
	row: R;
	rowKey: ScheduleKey;
	/** Перед строкой жирная черта. */
	isGroupStart: boolean;
	axis: ScheduleAxis;
	/** `undefined`: событий нет. */
	layout: TimelineRowLayout<T> | undefined;
	look: ScheduleEventLook<T, TimelineView>;
}

function Row<T, R>({
	ref,
	index,
	row,
	rowKey,
	isGroupStart,
	axis,
	layout,
	look,
	renderRow,
	onSlotClick,
	onSlotDoubleClick
}: TimelineRowProps<T, R>) {
	/** Нажатие на пустое место дорожки. На событии срабатывает само событие. */
	const handleSlot = (nativeEvent: MouseEvent<HTMLElement>, onSlot: TimelineProps<T, R>['onSlotClick']) => {
		if (!onSlot || !isOwnTarget(nativeEvent) || (nativeEvent.target as Element).closest('[data-timeline-event]')) {
			return;
		}

		const { left, width } = nativeEvent.currentTarget.getBoundingClientRect();
		const cell = Math.min(axis.cells - 1, Math.max(0, Math.floor((nativeEvent.clientX - left) / width * axis.cells)));
		const wall = getCellStart(axis, cell);
		const start = fromWallTime(wall, look.timeZone);
		// полчаса длятся полчаса и в день перевода часов, а сутки в него короче или длиннее
		const end = axis.isDaily
			? fromWallTime(wall + axis.cellMs, look.timeZone)
			: new Date(start.getTime() + axis.cellMs);

		onSlot({ row, start, end }, nativeEvent);
	};

	return (
		<div
			ref={ref}
			data-index={index}
			data-timeline-row={rowKey}
			data-group-start={isGroupStart || undefined}
			className={styles.row}
			style={{ '--timeline-lanes': Math.max(1, layout?.lanes ?? 0) } as CSSProperties}
		>
			<div data-timeline-row-head className={styles.rowHead}>{renderRow(row)}</div>
			<div
				data-timeline-track
				className={styles.track}
				onClick={(nativeEvent) => {
					handleSlot(nativeEvent, onSlotClick);
				}}
				onDoubleClick={(nativeEvent) => {
					handleSlot(nativeEvent, onSlotDoubleClick);
				}}
			>
				{layout?.events.map(({ event, key, cells, lane, isCutStart, isCutEnd }) => (
					<ScheduleEvent
						key={key}
						data-timeline-event={key}
						event={event}
						eventKey={key}
						look={look}
						isCutStart={isCutStart}
						isCutEnd={isCutEnd}
						style={{
							'--timeline-lane': lane,
							insetInlineStart: `${String(cells.from / axis.cells * 100)}%`,
							insetInlineEnd: `${String(100 - cells.to / axis.cells * 100)}%`
						} as CSSProperties}
					/>
				))}
			</div>
		</div>
	);
}

/** Строка ленты. При прокрутке перерисовываются только новые. */
export const TimelineRow = memo(Row) as typeof Row;
