import { useControllableValue } from '../use-controllable-value';

/** Дата страницы. `new Date('')` это не дата, в поле её быть не должно. */
export const toValidDate = (date: Date | null) => date && !Number.isNaN(date.getTime()) ? date : null;

interface DateValueOptions {
	value: Date | null | undefined;
	defaultValue: Date | null;
	onValueChange: ((value: Date | null) => void) | undefined;
	/** Другой объект с тем же днём это прежнее значение. */
	isEqual: (first: Date | null, second: Date | null) => boolean;
}

/** Значение поля с датой. */
export function useDateValue({ isEqual, ...rest }: DateValueOptions) {
	const [date, setDate] = useControllableValue({
		...rest,
		isEqual: (first, second) => first === second || isEqual(first, second)
	});

	return [toValidDate(date), setDate] as const;
}
