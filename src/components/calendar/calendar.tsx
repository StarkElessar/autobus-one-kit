import styles from './calendar.module.scss';

import cn from 'classnames';
import type { ComponentPropsWithRef } from 'react';

import { CalendarBase } from '#internal';
import { DateUnit, isSame } from '#internal/date/date';
import { useDateValue } from '#internal/date/use-date-value';
import { useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'defaultValue' | 'onSelect' | 'children' | 'dangerouslySetInnerHTML'>;

/** Принимает всё, что принимает `<div>`, включая `ref`. */
export interface CalendarProps extends NativeProps {
	/** Местная дата, без времени это 00:00. `null`: ничего не выбрано. */
	value?: Date | null | undefined;
	defaultValue?: Date | null | undefined;
	onValueChange?: ((value: Date) => void) | undefined;
	/**
	 * Что выбирают: день, месяц или год. Месяц и год отдают первое число.
	 * @default 'day'
	 */
	unit?: DateUnit | undefined;
	/** @default 01.01.1900 */
	min?: Date | undefined;
	/** @default 31.12.2099 */
	max?: Date | undefined;
	/** Закрывает отдельные дни, а при `unit='month'` и `'year'` месяцы и годы: приходит их первое число. */
	isDateDisabled?: ((date: Date) => boolean) | undefined;
	disabled?: boolean | undefined;
	/** Красная рамка. Внутри `Field` с ошибкой ставится сама. */
	invalid?: boolean | undefined;
}

/** Календарь на странице: виден всегда, значение выбирают кликом или клавишами. */
export function Calendar({
	value,
	defaultValue = null,
	onValueChange,
	unit = DateUnit.Day,
	invalid: ownInvalid,
	className,
	...rest
}: CalendarProps) {
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });
	const translate = useTranslate();
	const [date, setDate] = useDateValue({
		value,
		defaultValue,
		onValueChange: (next) => {
			if (next) {
				onValueChange?.(next);
			}
		},
		isEqual: (first, second) => isSame(first, second, unit)
	});

	return (
		<CalendarBase
			aria-label={labelledBy === undefined ? translate('calendar') : undefined}
			{...rest}
			aria-labelledby={labelledBy}
			data-invalid={invalid || undefined}
			className={cn(styles.calendar, className)}
			date={date}
			unit={unit}
			isFocusable
			isSelected={(checked) => isSame(checked, date, unit)}
			onSelect={setDate}
		/>
	);
}
