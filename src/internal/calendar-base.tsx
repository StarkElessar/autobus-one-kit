import styles from './calendar.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, type KeyboardEvent, useId, useLayoutEffect, useRef, useState } from 'react';

import { Icon } from '#components/icon';
import { chevronLeftIcon, chevronRightIcon } from '#icons';

import { CalendarGrid, type CalendarMultiple } from './calendar-grid';
import {
	addDays,
	addMonths,
	clampDate,
	createDate,
	type DateLimits,
	DateUnit,
	endOf,
	isSame,
	isWithin,
	moveDate,
	startOf,
	withDefaultLimits
} from './date/date';
import { getDateNames } from './date/date-names';
import { formatDate } from './date/date-text';
import { useToday } from './date/use-today';
import { useLocale, useTranslate } from './kit-context';

const upperLevel = { [DateUnit.Day]: DateUnit.Month, [DateUnit.Month]: DateUnit.Year, [DateUnit.Year]: null };
const lowerLevel = { [DateUnit.Day]: DateUnit.Day, [DateUnit.Month]: DateUnit.Day, [DateUnit.Year]: DateUnit.Month };
const monthsInPage = { [DateUnit.Day]: 1, [DateUnit.Month]: 12, [DateUnit.Year]: 120 };

/** Первый и последний день того, что видно на этом уровне. */
function getPage(date: Date, level: DateUnit): { first: Date; last: Date } {
	if (level === DateUnit.Year) {
		const year = date.getFullYear() - date.getFullYear() % 10;

		return { first: createDate(year, 0), last: createDate(year + 9, 11, 31) };
	}

	const unit = level === DateUnit.Day ? DateUnit.Month : DateUnit.Year;

	return { first: startOf(date, unit), last: endOf(date, unit) };
}

export interface CalendarBaseProps extends DateLimits, Omit<ComponentPropsWithRef<'div'>, 'onSelect' | 'children'> {
	/** Эту дату календарь показывает. Когда она сменится, он перейдёт к ней. */
	date: Date | null;
	/** Что выбирают. Уровни мельче не показываются. */
	unit: DateUnit;
	isDateDisabled?: ((date: Date) => boolean) | undefined;
	disabled?: boolean | undefined;
	/** Календарь стоит на странице и принимает фокус. В панели поля фокус остаётся в поле. */
	isFocusable: boolean;
	isSelected: (date: Date) => boolean;
	onSelect: (date: Date) => void;
	/** Сегодняшний день, если он не по часам браузера. */
	today?: Date | undefined;
	/** Выбирают несколько дней: вид плотнее, ряды с заголовками, подписи «сегодня» нет. */
	multiple?: CalendarMultiple | undefined;
}

/** Сетка дат с листанием. Что значит выбор, решает компонент поверх основы. */
export function CalendarBase({
	date,
	unit,
	min: ownMin,
	max: ownMax,
	isDateDisabled,
	disabled = false,
	isFocusable,
	isSelected,
	onSelect,
	today: givenToday,
	multiple,
	className,
	onMouseDown,
	...rest
}: CalendarBaseProps) {
	const translate = useTranslate();
	const locale = useLocale();
	const browserToday = useToday();
	const today = givenToday ?? browserToday;
	const titleId = useId();
	const rootRef = useRef<HTMLDivElement>(null);
	const shouldFocusRef = useRef(false);
	const isGridFocusedRef = useRef(false);
	const limits = withDefaultLimits({ min: ownMin, max: ownMax });
	const [knownDate, setKnownDate] = useState(date);
	const [knownUnit, setKnownUnit] = useState(unit);
	const [level, setLevel] = useState(unit);
	const [position, setPosition] = useState(date ?? today);

	if (date !== knownDate) {
		setKnownDate(date);

		// прежний день новым объектом не сбивает месяц, до которого долистали
		if (date && !isSame(date, knownDate, unit)) {
			setPosition(date);
			setLevel(unit);
		}
	}

	if (unit !== knownUnit) {
		setKnownUnit(unit);
		setLevel(unit);
	}

	/** За границы не листается ни кнопками, ни клавишами. */
	const active = clampDate(position, limits);
	const upper = upperLevel[level];
	const page = getPage(active, level);
	const canGoBack = isWithin(addDays(page.first, -1), { min: limits.min }, DateUnit.Day);
	const canGoForward = isWithin(addDays(page.last, 1), { max: limits.max }, DateUnit.Day);

	const isAvailable = (checked: Date, checkedLevel: DateUnit) => isWithin(checked, limits, checkedLevel)
		&& !(checkedLevel === unit && isDateDisabled?.(startOf(checked, unit)));

	const title = level === DateUnit.Year
		? `${String(page.first.getFullYear())}-${String(page.last.getFullYear())}`
		: formatDate(active, { unit: level === DateUnit.Day ? DateUnit.Month : DateUnit.Year, locale });

	const todayText = unit === DateUnit.Day ? getDateNames(locale).formatLong(today) : formatDate(today, { unit, locale });
	const isTodayAvailable = isAvailable(today, unit);

	const pick = (picked: Date) => {
		// несколько дней выбирают подряд: месяц под мышью не меняется
		if (!multiple || level !== unit || isSame(picked, active, DateUnit.Month)) {
			setPosition(picked);
		}

		if (level === unit) {
			onSelect(startOf(picked, unit));

			return;
		}

		setLevel(lowerLevel[level]);
		// ячейка, которую нажали, исчезнет вместе с уровнем
		shouldFocusRef.current = isFocusable;
	};

	const handleKey = (event: KeyboardEvent, from: Date) => {
		const next = event.altKey || event.ctrlKey || event.metaKey ? null : moveDate(from, event.key, level, event.shiftKey);

		if (next) {
			event.preventDefault();
			setPosition(next);
			shouldFocusRef.current = true;
		}
	};

	const renderArrow = (direction: 1 | -1, isAvailableThere: boolean) => (
		<button
			type='button'
			disabled={disabled}
			// `disabled` у самой кнопки отобрал бы фокус, как только долистали до границы
			aria-disabled={!isAvailableThere || undefined}
			tabIndex={isFocusable ? undefined : -1}
			aria-label={translate(direction === 1 ? 'next' : 'previous')}
			data-affix
			className={cn(styles.button, styles.arrow)}
			onClick={() => {
				setPosition(addMonths(active, direction * monthsInPage[level]));
			}}
		>
			<Icon icon={direction === 1 ? chevronRightIcon : chevronLeftIcon}/>
		</button>
	);

	useLayoutEffect(() => {
		// кнопку с фокусом могла убрать и страница, когда показала другой месяц: события об уходе при этом нет
		const isLost = isGridFocusedRef.current && document.activeElement === document.body;

		if (shouldFocusRef.current || isLost) {
			shouldFocusRef.current = false;
			rootRef.current?.querySelector<HTMLElement>('[data-active]')?.focus();
			// если фокус уже стоял здесь, события не будет, а недоступная кнопка его не возьмёт
			isGridFocusedRef.current = Boolean(rootRef.current?.contains(document.activeElement));
		}
	});

	return (
		<div
			role='group'
			{...rest}
			className={cn(styles.calendar, className)}
			onMouseDown={(event) => {
				// в панели нажатие не забирает фокус у поля
				if (!isFocusable) {
					event.preventDefault();
				}

				onMouseDown?.(event);
			}}
		>
			<div ref={rootRef} className={styles.content} data-dense={Boolean(multiple) || undefined}>
				<div className={styles.header}>
					{renderArrow(-1, canGoBack)}
					<button
						type='button'
						id={titleId}
						disabled={disabled}
						aria-disabled={upper === null || undefined}
						aria-live='polite'
						tabIndex={isFocusable ? undefined : -1}
						title={upper === null ? undefined : translate(upper === DateUnit.Month ? 'chooseMonth' : 'chooseYear')}
						data-affix
						className={cn(styles.button, styles.title)}
						onClick={() => {
							if (upper) {
								setLevel(upper);
							}
						}}
					>
						{title}
					</button>
					{renderArrow(1, canGoForward)}
				</div>
				<CalendarGrid
					titleId={titleId}
					level={level}
					active={active}
					today={today}
					isFocusable={isFocusable}
					disabled={disabled}
					isSelected={(checked) => level === unit && isSelected(checked)}
					isAvailable={(checked) => isAvailable(checked, level)}
					onPick={pick}
					onKeyDown={handleKey}
					onFocusChange={(isFocused) => {
						isGridFocusedRef.current = isFocused;
					}}
					multiple={multiple}
				/>
				{!multiple && (
					<div className={styles.footer}>
						<button
							type='button'
							disabled={disabled}
							aria-disabled={!isTodayAvailable || undefined}
							tabIndex={isFocusable ? undefined : -1}
							aria-label={translate('today', { date: todayText })}
							data-affix
							className={cn(styles.button, styles.today)}
							onClick={() => {
								if (isTodayAvailable) {
									setPosition(today);
									setLevel(unit);
									onSelect(startOf(today, unit));
								}
							}}
						>
							{todayText}
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
