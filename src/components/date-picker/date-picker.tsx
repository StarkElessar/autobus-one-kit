import { useId, useRef } from 'react';

import { calendarIcon } from '#icons';
import { CalendarPopup, DateInput, type DateInputNativeProps, OpenButton } from '#internal';
import { DateUnit, isSame, isWithin, withDefaultLimits } from '#internal/date/date';
import { formatDate, parseDate } from '#internal/date/date-text';
import { useDateValue } from '#internal/date/use-date-value';
import { useLocale, useTranslate } from '#internal/kit-context';
import { useDropDown } from '#internal/use-drop-down';
import { useTextDraft } from '#internal/use-text-draft';

/** `className` и `style` уходят на рамку поля, остальное на `<input>`. */
export interface DatePickerProps extends DateInputNativeProps {
	/**
	 * Местная дата, время у неё 00:00. `null` это пустое поле или неверный текст. Такой текст остаётся в поле,
	 * пока значение не сменится, поэтому «Сбросить» в фильтре меняет ещё и `key`.
	 */
	value?: Date | null | undefined;
	defaultValue?: Date | null | undefined;
	/** Срабатывает при выборе в календаре, по Enter и при уходе с поля, а не на каждой цифре. */
	onValueChange?: ((value: Date | null) => void) | undefined;
	/**
	 * Что выбирают: день, месяц или год. Месяц и год отдают первое число.
	 * @default 'day'
	 */
	unit?: DateUnit | undefined;
	/**
	 * Раньше этой даты выбрать и набрать нельзя.
	 * @default 01.01.1900
	 */
	min?: Date | undefined;
	/** @default 31.12.2099 */
	max?: Date | undefined;
	/** Закрывает отдельные дни, а при `unit='month'` и `'year'` месяцы и годы: приходит их первое число. */
	isDateDisabled?: ((date: Date) => boolean) | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
}

/** Поле с датой: её набирают или выбирают в календаре под полем. */
export function DatePicker({
	value,
	defaultValue = null,
	onValueChange,
	unit = DateUnit.Day,
	min,
	max,
	isDateDisabled,
	onOpenChange,
	disabled = false,
	readOnly = false,
	...rest
}: DatePickerProps) {
	const translate = useTranslate();
	const locale = useLocale();
	const calendarId = useId();
	const controlRef = useRef<HTMLInputElement>(null);
	const frameRef = useRef<HTMLSpanElement>(null);
	const isEqual = (first: Date | null, second: Date | null) => isSame(first, second, unit);
	const [date, setDate] = useDateValue({ value, defaultValue, onValueChange, isEqual });

	const parse = (text: string) => {
		const parsed = parseDate(text, { unit, locale });

		return parsed && isWithin(parsed, withDefaultLimits({ min, max }), unit) && !isDateDisabled?.(parsed) ? parsed : null;
	};

	const { typed, take, ...draft } = useTextDraft({
		controlRef,
		value: date,
		setValue: setDate,
		isEqual,
		parse,
		format: (shown) => formatDate(shown, { unit, locale }),
		errorText: translate('invalidDate')
	});

	const { isOpen, open, close } = useDropDown({ controlRef, readOnly, onOpenChange });

	return (
		<DateInput
			{...rest}
			disabled={disabled}
			readOnly={readOnly}
			controlRef={controlRef}
			frameRef={frameRef}
			draft={draft}
			isOpen={isOpen}
			onOpen={open}
			onClose={close}
			after={(
				<>
					<OpenButton
						icon={calendarIcon}
						label={translate('showCalendar')}
						isOpen={isOpen}
						disabled={disabled || readOnly}
						popupId={calendarId}
						onClick={() => {
							controlRef.current?.focus({ preventScroll: true });
							(isOpen ? close : open)();
						}}
					/>
					{isOpen && (
						<CalendarPopup
							id={calendarId}
							anchor={frameRef}
							date={typed}
							unit={unit}
							min={min}
							max={max}
							isDateDisabled={isDateDisabled}
							onSelect={(selected) => {
								close();
								take(selected);
							}}
							onClose={close}
						/>
					)}
				</>
			)}
		/>
	);
}
