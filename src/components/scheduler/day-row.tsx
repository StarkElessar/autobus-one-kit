import styles from './scheduler.module.scss';

import cn from 'classnames';
import { type CSSProperties, type MouseEvent, type ReactNode, useMemo } from 'react';

import { DateUnit, isSame } from '#internal/date/date';
import { useNonWorkingDays } from '#internal/kit-context';
import { isOwnTarget } from '#internal/schedule/is-own-target';
import type { ScheduleEventLook } from '#internal/schedule/schedule-props';
import { dayMs, fromWallTime, toWallDay } from '#internal/schedule/wall-time';

import { getDayKey } from './day-key';
import type { EventPiece } from './place-events';
import { SchedulerEventPiece } from './scheduler-event-piece';
import type { SchedulerProps } from './scheduler-types';
import type { SchedulerDrag } from './use-scheduler-drag';

interface DayRowProps<T> extends Pick<SchedulerProps<T>, 'onSlotClick' | 'onSlotDoubleClick'> {
	days: readonly Date[];
	today: Date;
	pieces: ReadonlyArray<EventPiece<T>>;
	copies: ReadonlyArray<EventPiece<T>>;
	look: ScheduleEventLook<T>;
	drag: SchedulerDrag<T>;
	/** Месяц: у дней числа, дни других месяцев бледнее. Без него это полоса длинных событий. */
	month?: Date | undefined;
	renderDay?: ((day: Date) => ReactNode) | undefined;
}

/** Больше рядов в полосе не видно, они прокручиваются. */
const maxLanes = 4;

/** Дни в ряд, события полосами друг под другом: неделя месяца или полоса над сеткой. */
export function DayRow<T>({
	days,
	today,
	pieces,
	copies,
	look,
	drag,
	month,
	renderDay,
	onSlotClick,
	onSlotDoubleClick
}: DayRowProps<T>) {
	const isNonWorkingDay = useNonWorkingDays();
	const lanes = useMemo(() => Math.max(1, ...pieces.map((piece) => piece.lanes)), [pieces]);

	const handleSlot = (day: Date, nativeEvent: MouseEvent<HTMLElement>, onSlot: SchedulerProps<T>['onSlotClick']) => {
		if (isOwnTarget(nativeEvent)) {
			const wall = toWallDay(day);

			onSlot?.({ start: fromWallTime(wall, look.timeZone), end: fromWallTime(wall + dayMs, look.timeZone) }, nativeEvent);
		}
	};

	/** Копия остаётся в ряду своего события: полоса из многих рядов бывает прокручена. */
	const getCopyLane = ({ item }: EventPiece<T>) => pieces.find((piece) => piece.item.key === item.key)?.lane ?? 0;

	const getPlace = ({ cells: { from, to } }: EventPiece<T>, lane: number): CSSProperties => ({
		gridColumn: `${String(from + 1)} / ${String(to + 1)}`,
		// первый ряд занят числами
		gridRow: lane + 2
	});

	return (
		<div
			data-scheduler-row
			data-scheduler-week={month ? '' : undefined}
			data-scheduler-strip={month ? undefined : ''}
			data-crowded={(!month && lanes > maxLanes) || undefined}
			className={cn(styles.dayRow, month ? styles.week : styles.strip)}
			style={{ '--scheduler-lanes': lanes, '--scheduler-row-days': days.length } as CSSProperties}
		>
			{days.map((day, index) => (
				<div
					key={day.getTime()}
					data-scheduler-cell={getDayKey(day)}
					data-outside={(month && !isSame(day, month, DateUnit.Month)) || undefined}
					data-today={isSame(day, today, DateUnit.Day) || undefined}
					data-non-working={isNonWorkingDay(day) || undefined}
					className={styles.cell}
					style={{ gridColumn: index + 1 }}
					onClick={(nativeEvent) => {
						handleSlot(day, nativeEvent, onSlotClick);
					}}
					onDoubleClick={(nativeEvent) => {
						handleSlot(day, nativeEvent, onSlotDoubleClick);
					}}
				>
					{renderDay?.(day)}
				</div>
			))}
			{pieces.map((piece) => (
				<SchedulerEventPiece
					key={piece.id}
					piece={piece}
					area='days'
					look={look}
					drag={drag}
					style={getPlace(piece, piece.lane)}
				/>
			))}
			{copies.map((piece) => (
				<SchedulerEventPiece
					key={`copy:${piece.id}`}
					isCopy
					piece={piece}
					area='days'
					look={look}
					drag={drag}
					style={getPlace(piece, getCopyLane(piece))}
				/>
			))}
		</div>
	);
}
