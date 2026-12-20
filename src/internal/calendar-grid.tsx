import styles from './calendar.module.scss';

import cn from 'classnames';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';

import { addMonths, DateUnit, getMonthDays, getWeekNumber, isSame, toUnitNumber, unitsInRow } from './date/date';
import { getDateNames } from './date/date-names';
import { formatDate } from './date/date-text';
import { useLocale, useNonWorkingDays, useTranslate } from './kit-context';

/** Вид одного дня. */
export interface CalendarDayProps {
	className?: string | undefined;
	style?: CSSProperties | undefined;
	/** Подсказка. Скринридер читает её после даты. */
	title?: string | undefined;
	/** Вместо числа. */
	children?: ReactNode;
}

export interface CalendarMultiple {
	readOnly: boolean;
	getDayProps: ((date: Date) => CalendarDayProps | undefined) | undefined;
	/** Нажали на заголовок ряда: приходят его дни, которые можно выбрать. */
	onToggle: (dates: Date[]) => void;
}

interface CalendarGridProps {
	titleId: string;
	/** Дни месяца, месяцы года или годы десятилетия. */
	level: DateUnit;
	/** Дата, с которой начинаются стрелки. Видны её месяц, год или десятилетие. */
	active: Date;
	today: Date;
	/** Из сетки можно выйти клавишами. Иначе Tab её обходит: фокус держит поле. */
	isFocusable: boolean;
	disabled: boolean;
	isSelected: (date: Date) => boolean;
	isAvailable: (date: Date) => boolean;
	onPick: (date: Date) => void;
	/** `from`: дата, на которой стоит фокус. */
	onKeyDown: (event: KeyboardEvent, from: Date) => void;
	onFocusChange: (isFocused: boolean) => void;
	multiple: CalendarMultiple | undefined;
}

const toRows = (dates: Date[], length: number) => Array.from(
	{ length: Math.ceil(dates.length / length) },
	(_, row) => dates.slice(row * length, (row + 1) * length)
);

const getDates = (active: Date, level: DateUnit): Date[] => ({
	[DateUnit.Day]: () => getMonthDays(active),
	[DateUnit.Month]: () => Array.from({ length: 12 }, (_, month) => addMonths(active, month - active.getMonth())),
	[DateUnit.Year]: () => Array.from({ length: 10 }, (_, year) => addMonths(active, (year - active.getFullYear() % 10) * 12))
}[level]());

export function CalendarGrid({
	titleId,
	level,
	active,
	today,
	isFocusable,
	disabled,
	isSelected,
	isAvailable,
	onPick,
	onKeyDown,
	onFocusChange,
	multiple
}: CalendarGridProps) {
	const locale = useLocale();
	const translate = useTranslate();
	const isNonWorkingDay = useNonWorkingDays();
	const names = getDateNames(locale);
	const isDays = level === DateUnit.Day;

	const rows = toRows(getDates(active, level), isDays ? 7 : unitsInRow);
	const isOutside = (date: Date) => isDays && !isSame(date, active, DateUnit.Month);

	const toggle = (dates: (Date | undefined)[]) => {
		multiple?.onToggle(dates.filter((date) => date !== undefined).filter((date) => !isOutside(date) && isAvailable(date)));
	};

	const toggleWeekday = (index: number) => {
		toggle(rows.map((dates) => dates[index]));
	};

	/** Заголовок недели или дня недели. Tab его обходит: с клавиатуры ряд переключают Shift и Ctrl. */
	const renderHeading = (text: ReactNode, label: string, onClick: () => void) => multiple && !multiple.readOnly
		? (
			<button
				type='button'
				disabled={disabled}
				tabIndex={-1}
				aria-label={label}
				data-affix
				className={styles.heading}
				onClick={onClick}
			>
				{text}
			</button>
		)
		: text;

	/** Не кликом: с Ctrl и Enter браузер его не присылает. */
	const handleDayKey = (event: KeyboardEvent, date: Date, dates: Date[]) => {
		const isPress = event.key === ' ' || event.key === 'Enter';

		if (!isDays || !multiple || !isPress || event.shiftKey === event.ctrlKey) {
			onKeyDown(event, date);

			return;
		}

		event.preventDefault();

		if (event.shiftKey) {
			toggle(dates);
		}
		else {
			toggleWeekday(dates.indexOf(date));
		}
	};

	const renderWeek = (dates: Date[]) => {
		const week = dates[0] && getWeekNumber(dates[0]);

		return (
			<th scope='row' className={styles.week}>
				{renderHeading(
					week,
					translate('week', { number: String(week) }),
					() => {
						toggle(dates);
					}
				)}
			</th>
		);
	};

	const getText = (date: Date): ReactNode => ({
		[DateUnit.Day]: date.getDate(),
		[DateUnit.Month]: names.shortMonths[date.getMonth()],
		[DateUnit.Year]: date.getFullYear()
	}[level]);

	const getLabel = (date: Date, isNonWorking: boolean) => {
		const label = isDays ? names.formatFull(date) : formatDate(date, { unit: level, locale });

		return isNonWorking ? translate('nonWorkingDay', { date: label }) : label;
	};

	return (
		<table
			role='grid'
			aria-labelledby={titleId}
			aria-multiselectable={Boolean(multiple) || undefined}
			aria-readonly={multiple?.readOnly || undefined}
			className={styles.grid}
			onFocus={() => {
				onFocusChange(true);
			}}
			onBlur={() => {
				onFocusChange(false);
			}}
			onKeyDown={(event) => {
				// фокус не на дате: в заголовок ряда он попадает мышью
				if (!event.defaultPrevented) {
					onKeyDown(event, active);
				}
			}}
		>
			{isDays && (
				<thead>
					<tr>
						{multiple && <td/>}
						{names.weekdays.map(({ short, long }, index) => (
							<th
								key={long}
								scope='col'
								abbr={long}
								className={styles.weekday}
							>
								{renderHeading(
									short,
									long,
									() => {
										toggleWeekday(index);
									}
								)}
							</th>
						))}
					</tr>
				</thead>
			)}
			<tbody>
				{rows.map((dates) => (
					<tr key={dates[0] && toUnitNumber(dates[0], level)}>
						{isDays && multiple && renderWeek(dates)}
						{dates.map((date) => {
							const isActive = isSame(date, active, level);
							const isNonWorking = isDays && isNonWorkingDay(date);
							const { title, children, ...look } = isDays && multiple?.getDayProps?.(date) || {};
							const label = getLabel(date, isNonWorking);

							return (
								<td
									// без дня: после выбора месяца он другой, а ячейка с фокусом должна остаться
									key={toUnitNumber(date, level)}
									role='gridcell'
									aria-selected={isSelected(date)}
									className={styles.cell}
								>
									<button
										type='button'
										style={look.style}
										title={title}
										disabled={disabled}
										tabIndex={isFocusable && isActive ? 0 : -1}
										aria-label={title ? `${label}, ${title}` : label}
										aria-current={isSame(date, today, level) ? 'date' : undefined}
										aria-disabled={!isAvailable(date) || undefined}
										data-active={isActive || undefined}
										// подпись поля ведёт на день, который сейчас обходит Tab
										data-affix={!isActive || undefined}
										data-outside={isOutside(date) || undefined}
										data-non-working={isNonWorking || undefined}
										className={cn(styles.date, isDays ? styles.day : styles.unit, look.className)}
										onClick={() => {
											if (isAvailable(date)) {
												onPick(date);
											}
										}}
										onKeyDown={(event) => {
											handleDayKey(event, date, dates);
										}}
									>
										{children ?? getText(date)}
									</button>
								</td>
							);
						})}
					</tr>
				))}
			</tbody>
		</table>
	);
}
