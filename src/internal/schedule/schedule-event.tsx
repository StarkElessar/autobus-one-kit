import styles from './schedule-event.module.scss';

import type { ComponentPropsWithRef, ReactNode } from 'react';

import { toEventDate } from './event-span';
import { formatEventTime } from './event-time';
import { isOwnTarget } from './is-own-target';
import type { EventDates, ScheduleEventLook, ScheduleKey } from './schedule-props';
import { ScheduleView } from './schedule-view';

interface ScheduleEventProps<T, V extends ScheduleView> extends Omit<ComponentPropsWithRef<'div'>, 'children' | 'className'> {
	event: T;
	eventKey: ScheduleKey;
	look: ScheduleEventLook<T, V>;
	/** Новое время, если событие переносят. */
	dates?: EventDates | undefined;
	/** Начало или конец ушли за период. */
	isCutStart: boolean;
	isCutEnd: boolean;
	/** Время идёт вниз, а не вправо. */
	isVertical?: boolean | undefined;
	/** Края, за которые событие растягивают. */
	handles?: ReactNode;
}

/** Событие в сетке. Место задаёт календарь через `style`. */
export function ScheduleEvent<T, V extends ScheduleView>({
	event,
	eventKey,
	look: {
		view,
		timeZone,
		getStart,
		getEnd,
		getEventTitle,
		getEventColor,
		renderEvent,
		onEventClick,
		onEventDoubleClick
	},
	dates,
	isCutStart,
	isCutEnd,
	isVertical = false,
	handles,
	style,
	...rest
}: ScheduleEventProps<T, V>) {
	const { start, end } = dates ?? { start: toEventDate(getStart(event)), end: toEventDate(getEnd(event)) };
	const time = formatEventTime(start, end, timeZone);
	const color = getEventColor?.(event);

	return (
		<div
			{...rest}
			data-schedule-event={eventKey}
			data-vertical={isVertical || undefined}
			data-cut-start={isCutStart || undefined}
			data-cut-end={isCutEnd || undefined}
			data-clickable={Boolean(onEventClick ?? onEventDoubleClick) || undefined}
			tabIndex={onEventClick ? 0 : undefined}
			className={styles.event}
			style={{ ...style, ...color && { '--schedule-event-fill': color } }}
			onClick={(nativeEvent) => {
				if (isOwnTarget(nativeEvent)) {
					onEventClick?.(event, nativeEvent);
				}
			}}
			onDoubleClick={(nativeEvent) => {
				if (isOwnTarget(nativeEvent)) {
					onEventDoubleClick?.(event, nativeEvent);
				}
			}}
			onFocus={({ target }) => {
				// сам браузер не прокручивает к событию, которое видно частично или закрыто столбцом строк
				if (target.matches(':focus-visible')) {
					target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
				}
			}}
			onKeyDown={(nativeEvent) => {
				if (nativeEvent.key === 'Enter' && nativeEvent.target === nativeEvent.currentTarget) {
					nativeEvent.currentTarget.click();
				}
			}}
		>
			<div className={styles.content}>
				{renderEvent
					? renderEvent(event, { view, time })
					: (
						<>
							<div className={styles.name}>{getEventTitle?.(event)}</div>
							{/* в повестке у времени свой столбец */}
							{view !== ScheduleView.Agenda && <div className={styles.time}>{time}</div>}
						</>
					)}
			</div>
			{handles}
		</div>
	);
}
