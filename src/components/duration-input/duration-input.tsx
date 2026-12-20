import { useMemo } from 'react';

import { caretAltDownIcon } from '#icons';
import { type DateInputNativeProps, MinutesInput } from '#internal';
import { formatMinutes, parseMinutes } from '#internal/date/date-text';
import { getDurations } from '#internal/date/minutes';
import { useControllableValue } from '#internal/use-controllable-value';

/** `className` и `style` уходят на рамку поля, остальное на `<input>`. */
export interface DurationInputProps extends DateInputNativeProps {
	/** Минуты: `1530` это `25:30`. `null` это пустое поле или неверный текст. */
	value?: number | null | undefined;
	defaultValue?: number | null | undefined;
	/** Срабатывает при выборе в списке, по Enter и при уходе с поля, а не на каждой цифре. */
	onValueChange?: ((value: number | null) => void) | undefined;
	/**
	 * Меньше этого числа минут выбрать и набрать нельзя. Бывает отрицательным.
	 * @default 0
	 */
	min?: number | undefined;
	/**
	 * Больше этого числа минут выбрать и набрать нельзя.
	 * @default 6000
	 */
	max?: number | undefined;
	/** Через сколько минут идут пункты списка. По умолчанию чем дольше, тем реже: от 5 минут до часа. */
	step?: number | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
}

/** Длительность в часах и минутах: её набирают или выбирают в списке под полем. */
export function DurationInput({
	value,
	defaultValue = null,
	onValueChange,
	min = 0,
	max = 6000,
	step,
	...rest
}: DurationInputProps) {
	const [minutes, setMinutes] = useControllableValue({ value, defaultValue, onValueChange });
	const entries = useMemo(() => getDurations({ min, max, step }), [min, max, step]);

	return (
		<MinutesInput
			{...rest}
			value={minutes}
			setValue={setMinutes}
			isEqual={Object.is}
			toMinutes={Number}
			fromMinutes={Number}
			entries={entries}
			parse={(text) => {
				const parsed = parseMinutes(text);

				return parsed !== null && parsed >= min && parsed <= max ? parsed : null;
			}}
			format={formatMinutes}
			icon={caretAltDownIcon}
		/>
	);
}
