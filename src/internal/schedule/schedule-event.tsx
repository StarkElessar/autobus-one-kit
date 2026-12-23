import styles from './schedule-event.module.scss';

import type { ComponentPropsWithRef } from 'react';

import { toEventDate } from './event-span';
import { formatEventTime } from './event-time';
import { isOwnTarget } from './is-own-target';
import type { ScheduleEventLook, ScheduleKey } from './schedule-props';

interface ScheduleEventProps<T> extends Omit<ComponentPropsWithRef<'div'>, 'children' | 'className'> {
	event: T;
	eventKey: ScheduleKey;
	look: ScheduleEventLook<T>;
	/** Начало или конец ушли за период. */
	isCutStart: boolean;
	isCutEnd: boolean;
}

/** Событие в сетке. Место задаёт календарь через `style`. */
export function ScheduleEvent<T>({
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
	isCutStart,
	isCutEnd,
	style,
	...rest
}: ScheduleEventProps<T>) {
	const time = formatEventTime(toEventDate(getStart(event)), toEventDate(getEnd(event)), timeZone);
	const color = getEventColor?.(event);

	return (
		<div
			{...rest}
			data-schedule-event={eventKey}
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
							<div className={styles.time}>{time}</div>
						</>
					)}
			</div>
		</div>
	);
}
