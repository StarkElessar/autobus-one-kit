import styles from './schedule-toolbar.module.scss';

import { type ReactNode, useCallback, useRef, useState } from 'react';

import { Button } from '#components/button';
import { ButtonGroup } from '#components/button-group';
import { Icon } from '#components/icon';
import { calendarIcon, chevronLeftIcon, chevronRightIcon } from '#icons';

import { CalendarBase } from '../calendar-base';
import { DateUnit, isSame } from '../date/date';
import { useLocale, useTranslate } from '../kit-context';
import { Popup, PopupCloseReason } from '../popup';

import { getScheduleTitle, moveScheduleDate } from './schedule-range';
import { ScheduleView } from './schedule-view';

interface ScheduleToolbarProps<V extends ScheduleView> {
	date: Date;
	today: Date;
	view: V;
	views: readonly V[];
	onGo: (date: Date, view?: V) => void;
	start: ReactNode;
	end: ReactNode;
}

const viewLabels = {
	[ScheduleView.Day]: 'scheduleDay',
	[ScheduleView.WorkWeek]: 'scheduleWorkWeek',
	[ScheduleView.Week]: 'scheduleWeek',
	[ScheduleView.Month]: 'scheduleMonth',
	[ScheduleView.Agenda]: 'scheduleAgenda'
} as const;

/** Календарь открывается с фокусом на выбранном дне, иначе Tab с названия закрыл бы панель. */
const focusActive = (calendar: HTMLDivElement | null) => {
	calendar?.querySelector<HTMLElement>('[data-active]')?.focus({ preventScroll: true });
};

/** Шапка календаря с событиями: переходы, название периода и виды. */
export function ScheduleToolbar<V extends ScheduleView>({
	date,
	today,
	view,
	views,
	onGo,
	start,
	end
}: ScheduleToolbarProps<V>) {
	const translate = useTranslate();
	const locale = useLocale();
	const titleRef = useRef<HTMLButtonElement>(null);
	const [isOpen, setIsOpen] = useState(false);
	const unit = view === ScheduleView.Month ? DateUnit.Month : DateUnit.Day;

	const close = useCallback(
		(reason?: PopupCloseReason) => {
			setIsOpen(false);

			// панель исчезнет вместе с фокусом внутри неё. Клик мимо и уход по Tab ставят его сами
			if (reason === undefined || reason === PopupCloseReason.Escape) {
				titleRef.current?.focus({ preventScroll: true });
			}
		},
		[]
	);

	return (
		<div className={styles.toolbar}>
			{start}
			<div className={styles.navigation}>
				<Button
					onClick={() => {
						onGo(today);
					}}
				>
					{translate('scheduleToday')}
				</Button>
				<Button
					icon={chevronLeftIcon}
					aria-label={translate('previous')}
					onClick={() => {
						onGo(moveScheduleDate(date, view, -1));
					}}
				/>
				<Button
					icon={chevronRightIcon}
					aria-label={translate('next')}
					onClick={() => {
						onGo(moveScheduleDate(date, view, 1));
					}}
				/>
			</div>
			<button
				ref={titleRef}
				type='button'
				data-schedule-title
				aria-haspopup='dialog'
				aria-expanded={isOpen}
				className={styles.title}
				onClick={() => {
					setIsOpen(!isOpen);
				}}
			>
				<Icon icon={calendarIcon}/>
				<span aria-live='polite'>{getScheduleTitle(date, view, locale)}</span>
			</button>
			{isOpen && (
				<Popup anchor={titleRef} look='menu' isTabInside onClose={close}>
					<CalendarBase
						ref={focusActive}
						aria-label={translate('calendar')}
						date={date}
						today={today}
						unit={unit}
						isFocusable
						isSelected={(checked) => isSame(checked, date, unit)}
						onSelect={(picked) => {
							// месяц приходит первым числом, а день в нём уже может быть выбран
							onGo([date, today].find((known) => isSame(known, picked, unit)) ?? picked);
							close();
						}}
					/>
				</Popup>
			)}
			<div className={styles.end}>
				{end}
				{views.length > 1 && (
					<ButtonGroup.Root
						value={view}
						onValueChange={(next: V) => {
							onGo(date, next);
						}}
					>
						{views.map((item: ScheduleView) => (
							<ButtonGroup.Item key={item} value={item}>{translate(viewLabels[item])}</ButtonGroup.Item>
						))}
					</ButtonGroup.Root>
				)}
			</div>
		</div>
	);
}
