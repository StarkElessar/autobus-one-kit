import styles from './multi-calendar.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, useState } from 'react';

import { CalendarBase, type CalendarDayProps } from '#internal';
import { DateUnit, toUnitNumber } from '#internal/date/date';
import { toValidDate } from '#internal/date/use-date-value';
import { useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import { useControllableValue } from '#internal/use-controllable-value';

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'defaultValue' | 'onSelect' | 'children' | 'dangerouslySetInnerHTML'>;

/** Принимает всё, что принимает `<div>`, включая `ref`. */
export interface MultiCalendarProps extends NativeProps {
	/** Местные даты. Порядок любой, время не важно. */
	value?: readonly Date[] | undefined;
	defaultValue?: readonly Date[] | undefined;
	/** Приходят все выбранные дни по порядку. */
	onValueChange?: ((value: Date[]) => void) | undefined;
	/** Любой день месяца, который нужно показать. Без него сначала виден месяц первого выбранного дня. */
	month?: Date | undefined;
	/** @default 01.01.1900 */
	min?: Date | undefined;
	/** @default 31.12.2099 */
	max?: Date | undefined;
	/** Закрывает отдельные дни. */
	isDateDisabled?: ((date: Date) => boolean) | undefined;
	/** Вид дня: цвет, содержимое вместо числа, подсказка. */
	getDayProps?: ((date: Date) => CalendarDayProps | undefined) | undefined;
	disabled?: boolean | undefined;
	/** Красная рамка. Внутри `Field` с ошибкой ставится сама. */
	invalid?: boolean | undefined;
	/** Дни видны, но не меняются. */
	readOnly?: boolean | undefined;
}

const toNumber = (date: Date) => toUnitNumber(date, DateUnit.Day);
/** Дни без повторов и без `new Date('')`, который бывает у страницы. */
const toDays = (dates: readonly Date[]) => new Map(dates.filter(toValidDate).map((date) => [toNumber(date), date]));
const sort = (days: Map<number, Date>) => [...days].sort(([first], [second]) => first - second).map(([, date]) => date);
const noDates: readonly Date[] = [];

/** Календарь на странице, в котором выбирают несколько дней. */
export function MultiCalendar({
	value,
	defaultValue = noDates,
	onValueChange,
	month,
	getDayProps,
	readOnly = false,
	invalid: ownInvalid,
	className,
	...rest
}: MultiCalendarProps) {
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });
	const translate = useTranslate();
	const [dates, setDates] = useControllableValue<readonly Date[]>({
		value,
		defaultValue,
		onValueChange: (next) => {
			onValueChange?.([...next]);
		}
	});
	const selected = toDays(dates);
	const [firstShown] = useState(sort(selected)[0] ?? null);

	/** Добавляет недостающие дни, а если есть все, убирает их. */
	const toggle = (toggled: Date[]) => {
		const isAll = toggled.every((date) => selected.has(toNumber(date)));
		const next = new Map(selected);

		if (readOnly || toggled.length === 0) {
			return;
		}

		for (const date of toggled) {
			if (isAll) {
				next.delete(toNumber(date));
			}
			else {
				next.set(toNumber(date), date);
			}
		}

		setDates(sort(next));
	};

	return (
		<CalendarBase
			aria-label={labelledBy === undefined ? translate('calendar') : undefined}
			{...rest}
			aria-labelledby={labelledBy}
			data-invalid={invalid || undefined}
			className={cn(styles.calendar, className)}
			date={month ?? firstShown}
			unit={DateUnit.Day}
			isFocusable
			isSelected={(checked) => selected.has(toNumber(checked))}
			onSelect={(date) => {
				toggle([date]);
			}}
			multiple={{ readOnly, getDayProps, onToggle: toggle }}
		/>
	);
}
