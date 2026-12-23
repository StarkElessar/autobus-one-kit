import type { ComponentPropsWithRef, MouseEvent, ReactNode } from 'react';

import type { ScheduleHours } from './schedule-hours';
import type { ScheduleView } from './schedule-view';

export type ScheduleKey = string | number;

/** Первый и последний день периода, оба местные даты с 00:00. */
export interface ScheduleRange {
	start: Date;
	end: Date;
}

/** Начало и конец события, `null`: этого края нет. */
export interface EventDates {
	start: Date | null;
	end: Date | null;
}

/** Что ещё нужно знать, чтобы нарисовать событие. */
export interface ScheduleEventState<V extends ScheduleView = ScheduleView> {
	view: V;
	/** Время события строкой: `08:00 - 10:30`. В поясе `timeZone`. */
	time: string;
}

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'dangerouslySetInnerHTML'>;

/** Общие пропсы календарей с событиями. */
export interface ScheduleProps<T, V extends ScheduleView = ScheduleView> extends NativeProps {
	events: readonly T[];
	/** Ключ, который у событий не повторяется. */
	getEventKey: (event: T) => ScheduleKey;
	/** Начало. `null`: началось раньше периода. */
	getStart: (event: T) => Date | null | undefined;
	/** Конец. `null`: кончится позже периода. */
	getEnd: (event: T) => Date | null | undefined;
	getEventTitle?: ((event: T) => string) | undefined;
	/** Цвет фона, любой цвет CSS. */
	getEventColor?: ((event: T) => string | null | undefined) | undefined;
	/** Своё содержимое вместо названия и времени. */
	renderEvent?: ((event: T, state: ScheduleEventState<V>) => ReactNode) | undefined;
	onEventClick?: ((event: T, nativeEvent: MouseEvent<HTMLElement>) => void) | undefined;
	onEventDoubleClick?: ((event: T, nativeEvent: MouseEvent<HTMLElement>) => void) | undefined;
	/** Любой день, который нужно показать. Время не важно. */
	date?: Date | undefined;
	defaultDate?: Date | undefined;
	onDateChange?: ((date: Date) => void) | undefined;
	view?: V | undefined;
	defaultView?: V | undefined;
	onViewChange?: ((view: V) => void) | undefined;
	/** Виды, между которыми можно переключаться. По умолчанию все. */
	views?: readonly V[] | undefined;
	/** Человек перешёл к другому периоду: пора загрузить его события. */
	onRangeChange?: ((range: ScheduleRange) => void) | undefined;
	/** @default 'all' */
	hours?: ScheduleHours | undefined;
	/** Час, целое число. @default 6 */
	workDayStart?: number | undefined;
	/** Час, целое число. @default 21 */
	workDayEnd?: number | undefined;
	/** Пояс IANA: `Asia/Yekaterinburg`. Без него пояс браузера. */
	timeZone?: string | undefined;
	/** В начале шапки: название календаря. */
	toolbarStart?: ReactNode;
	/** Перед кнопками видов: сводка. */
	toolbarEnd?: ReactNode;
	loading?: boolean | undefined;
	/** `fill`: всё место, которое дала страница. @default 'fill' */
	height?: number | 'fill' | undefined;
	/** Вместо содержимого, когда показывать нечего. */
	emptyText?: ReactNode;
}

/** Как показывать события и что делать по нажатию: одно на весь календарь. */
export interface ScheduleEventLook<T, V extends ScheduleView = ScheduleView> extends Pick<
	ScheduleProps<T, V>,
	'getStart' | 'getEnd' | 'getEventTitle' | 'getEventColor' | 'renderEvent' | 'onEventClick' | 'onEventDoubleClick' | 'timeZone'
> {
	view: V;
}
