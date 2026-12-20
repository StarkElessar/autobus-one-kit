import { useId, useRef, useState } from 'react';

import { calendarIcon, clockIcon } from '#icons';
import { CalendarPopup, DateInput, type DateInputNativeProps, ListPopup, OpenButton } from '#internal';
import { clampDate, createDate, DateUnit, isSameMinute, isWithinMinutes, startOf, withDefaultLimits } from '#internal/date/date';
import { formatDateTime, getMinutes, parseDateTime, setMinutes } from '#internal/date/date-text';
import { getDayTimes } from '#internal/date/minutes';
import { useDateValue } from '#internal/date/use-date-value';
import { useDay } from '#internal/date/use-day';
import { useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import { useDropDown } from '#internal/use-drop-down';
import { useTextDraft } from '#internal/use-text-draft';
import { useTimeList } from '#internal/use-time-list';

const PickerPanel = {
	Calendar: 'calendar',
	Time: 'time'
} as const;

type PickerPanel = typeof PickerPanel[keyof typeof PickerPanel];

/** `className` и `style` уходят на рамку поля, остальное на `<input>`. */
export interface DateTimePickerProps extends DateInputNativeProps {
	/** Местные дата и время. `null` это пустое поле или неверный текст: он остаётся в поле, пока значение не сменится. */
	value?: Date | null | undefined;
	defaultValue?: Date | null | undefined;
	/** Срабатывает при выборе в панели, по Enter и при уходе с поля, а не на каждой цифре. */
	onValueChange?: ((value: Date | null) => void) | undefined;
	/**
	 * Раньше этой минуты выбрать и набрать нельзя.
	 * @default 01.01.1900 00:00
	 */
	min?: Date | undefined;
	/**
	 * Позже этой минуты выбрать и набрать нельзя. Дата без времени это полночь в начале дня.
	 * @default 31.12.2099 23:59
	 */
	max?: Date | undefined;
	/** Закрывает отдельные дни. */
	isDateDisabled?: ((date: Date) => boolean) | undefined;
	/**
	 * Через сколько минут идут пункты списка времени. Набрать можно любое время.
	 * @default 30
	 */
	step?: number | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
}

/** Дата и время в одном поле: их набирают или выбирают в календаре и в списке времени. */
export function DateTimePicker({
	value,
	defaultValue = null,
	onValueChange,
	min,
	max,
	isDateDisabled,
	step = 30,
	onOpenChange,
	disabled = false,
	readOnly = false,
	...rest
}: DateTimePickerProps) {
	const translate = useTranslate();
	const calendarId = useId();
	const controlRef = useRef<HTMLInputElement>(null);
	const frameRef = useRef<HTMLSpanElement>(null);
	const { labelledBy } = useFieldControl(rest);
	const limits = withDefaultLimits({ min, max });
	const [date, setDate] = useDateValue({ value, defaultValue, onValueChange, isEqual: isSameMinute });
	const { day: knownDay, keepDay } = useDay(date);
	/** День, в который встанет время без даты. */
	const day = date ?? clampDate(knownDay, limits);

	const isAllowed = (checked: Date) => isWithinMinutes(checked, limits) && !isDateDisabled?.(startOf(checked, DateUnit.Day));

	const parse = (text: string) => {
		const parsed = parseDateTime(text, { day });

		return parsed && isAllowed(parsed) ? parsed : null;
	};

	const { typed, take, edit, ...draft } = useTextDraft({
		controlRef,
		value: date,
		setValue: (next, isInvalid) => {
			keepDay(isInvalid);
			setDate(next);
		},
		isEqual: isSameMinute,
		parse,
		format: formatDateTime,
		errorText: translate('invalidDate')
	});

	const { isOpen, open, close } = useDropDown({ controlRef, readOnly, onOpenChange });
	const [panel, setPanel] = useState<PickerPanel>(PickerPanel.Calendar);
	const isCalendarOpen = isOpen && panel === PickerPanel.Calendar;
	const isTimeOpen = isOpen && panel === PickerPanel.Time;

	const toTime = (minutes: number) => setMinutes(typed ?? day, minutes);
	const { list, leave, choose, follow, handleKey } = useTimeList({
		entries: getDayTimes(typed ?? day, step).filter(({ id }) => {
			const time = toTime(Number(id));

			return time && isAllowed(time);
		}),
		stamp: date && date.getTime(),
		minutes: date && getMinutes(date),
		isOpen: isTimeOpen,
		close,
		onChoose: (minutes) => {
			take(toTime(minutes));
		}
	});

	const followTime = (time: Date | null) => {
		follow(time && getMinutes(time));
	};

	const chooseDay = (chosen: Date) => {
		const next = createDate(chosen.getFullYear(), chosen.getMonth(), chosen.getDate(), 0, typed ? getMinutes(typed) : 0);
		const { min: first, max: last } = limits;

		close();
		// прежнее время бывает за границей, которая стоит внутри этого дня
		take(isWithinMinutes(next, { min: first }) ? isWithinMinutes(next, { max: last }) ? next : last : first);
	};

	const toggle = (next: PickerPanel) => {
		controlRef.current?.focus({ preventScroll: true });

		if (isOpen && panel === next) {
			close();

			return;
		}

		setPanel(next);
		open();
		followTime(typed);
	};

	return (
		<DateInput
			{...rest}
			aria-controls={isTimeOpen ? list.domId : undefined}
			aria-activedescendant={isTimeOpen ? list.activeDomId : undefined}
			disabled={disabled}
			readOnly={readOnly}
			controlRef={controlRef}
			frameRef={frameRef}
			draft={{
				...draft,
				edit: (text) => {
					edit(text);
					followTime(parse(text));
				}
			}}
			isOpen={isOpen}
			onOpen={() => {
				if (open()) {
					setPanel(PickerPanel.Calendar);
				}
			}}
			onClose={close}
			onPanelKey={handleKey}
			after={(
				<>
					<OpenButton
						icon={clockIcon}
						label={translate('showTime')}
						isOpen={isTimeOpen}
						disabled={disabled || readOnly}
						popupId={list.domId}
						onClick={() => {
							toggle(PickerPanel.Time);
						}}
					/>
					<OpenButton
						icon={calendarIcon}
						label={translate('showCalendar')}
						isOpen={isCalendarOpen}
						disabled={disabled || readOnly}
						popupId={calendarId}
						onClick={() => {
							toggle(PickerPanel.Calendar);
						}}
					/>
					{isTimeOpen && (
						<ListPopup
							anchor={frameRef}
							list={list}
							selected={new Set(typed ? [getMinutes(typed)] : [])}
							empty={translate('noData')}
							aria-label={rest['aria-label']}
							aria-labelledby={labelledBy}
							onSelect={choose}
							onLeave={leave}
							onCancel={close}
						/>
					)}
					{isCalendarOpen && (
						<CalendarPopup
							id={calendarId}
							anchor={frameRef}
							date={typed}
							unit={DateUnit.Day}
							min={min}
							max={max}
							isDateDisabled={isDateDisabled}
							onSelect={chooseDay}
							onClose={close}
						/>
					)}
				</>
			)}
		/>
	);
}
