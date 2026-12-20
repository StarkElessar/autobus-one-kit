import { clockIcon } from '#icons';
import { type DateInputNativeProps, MinutesInput } from '#internal';
import { isSameMinute } from '#internal/date/date';
import { formatTime, getMinutes, parseTime, setMinutes } from '#internal/date/date-text';
import { getDayTimes } from '#internal/date/minutes';
import { useDateValue } from '#internal/date/use-date-value';
import { useDay } from '#internal/date/use-day';

/** `className` и `style` уходят на рамку поля, остальное на `<input>`. */
export interface TimePickerProps extends DateInputNativeProps {
	/** Дата, у которой меняется только время. `null` это пустое поле или неверный текст, тогда время встанет в сегодняшний день. */
	value?: Date | null | undefined;
	defaultValue?: Date | null | undefined;
	/** Срабатывает при выборе в списке, по Enter и при уходе с поля, а не на каждой цифре. */
	onValueChange?: ((value: Date | null) => void) | undefined;
	/**
	 * Через сколько минут идут пункты списка. Набрать можно любое время.
	 * @default 30
	 */
	step?: number | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
}

/** Время суток: его набирают или выбирают в списке под полем. */
export function TimePicker({
	value,
	defaultValue = null,
	onValueChange,
	step = 30,
	onOpenChange,
	...rest
}: TimePickerProps) {
	const [date, setDate] = useDateValue({ value, defaultValue, onValueChange, isEqual: isSameMinute });
	const { day, keepDay } = useDay(date);

	return (
		<MinutesInput
			{...rest}
			value={date}
			setValue={(next, isInvalid) => {
				keepDay(isInvalid);
				setDate(next);
			}}
			isEqual={isSameMinute}
			toMinutes={getMinutes}
			fromMinutes={(minutes) => setMinutes(day, minutes)}
			entries={getDayTimes(day, step)}
			parse={(text) => {
				const minutes = parseTime(text);

				return minutes === null ? null : setMinutes(day, minutes);
			}}
			format={formatTime}
			icon={clockIcon}
			onOpenChange={onOpenChange}
		/>
	);
}
