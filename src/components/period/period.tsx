import styles from './period.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, useContext, useRef } from 'react';

import { DatePicker } from '#components/date-picker';
import { DateTimePicker } from '#components/date-time-picker';
import { TimePicker } from '#components/time-picker';
import type { DateInputNativeProps } from '#internal';
import { BlankContext } from '#internal/blank-context';
import { FieldContext, useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import { useControllableState } from '#internal/use-controllable-value';
import { useMergedRef } from '#internal/use-merged-ref';

import { isSamePeriodEnd, type PeriodEnd, PeriodKind, type PeriodValue, settlePeriod } from './settle-period';

/** `name`, `ref`, `placeholder` и прочее для одного из полей. */
type PeriodFieldProps = Omit<DateInputNativeProps, 'disabled' | 'readOnly' | 'invalid'>;

/** `className`, `style` и остальное уходят на группу из двух полей. */
export interface PeriodProps extends Omit<ComponentPropsWithRef<'div'>, 'defaultValue' | 'children' | 'role' | 'dangerouslySetInnerHTML'> {
	/** `null` это пустое поле или неверный текст. Конец месяца и года это их последняя секунда, у дня время 00:00. */
	value?: PeriodValue | undefined;
	defaultValue?: PeriodValue | undefined;
	/** Срабатывает один раз, даже если вслед за одним полем изменилось второе. */
	onValueChange?: ((value: PeriodValue) => void) | undefined;
	/**
	 * Что выбирают.
	 * @default 'day'
	 */
	kind?: PeriodKind | undefined;
	/** Период длиннее укоротится, а пустое поле рядом с заполненным получит самую дальнюю дату. Для времени не действует. */
	maxYears?: number | undefined;
	/**
	 * Раньше этой даты выбрать и набрать нельзя. Для времени не действует.
	 * @default 01.01.1900
	 */
	min?: Date | undefined;
	/** @default 31.12.2099 */
	max?: Date | undefined;
	/**
	 * Через сколько минут идут пункты списка времени.
	 * @default 30
	 */
	step?: number | undefined;
	disabled?: boolean | undefined;
	readOnly?: boolean | undefined;
	invalid?: boolean | undefined;
	fromProps?: PeriodFieldProps | undefined;
	toProps?: PeriodFieldProps | undefined;
}

interface PeriodPickerProps extends DateInputNativeProps, Pick<PeriodProps, 'min' | 'max' | 'step'> {
	kind: PeriodKind;
	value: Date | null;
	onValueChange: (value: Date | null) => void;
	onBlank: () => void;
}

function PeriodPicker({ onBlank, ...rest }: PeriodPickerProps) {
	return <BlankContext value={onBlank}><PeriodInput {...rest}/></BlankContext>;
}

function PeriodInput({ kind, min, max, step, ...rest }: Omit<PeriodPickerProps, 'onBlank'>) {
	switch (kind) {
		case PeriodKind.Time: return <TimePicker {...rest} step={step}/>;
		case PeriodKind.DateTime: return <DateTimePicker {...rest} min={min} max={max} step={step}/>;
		default: return <DatePicker {...rest} unit={kind} min={min} max={max}/>;
	}
}

const emptyPeriod: PeriodValue = { from: null, to: null };

/** Начало и конец. Если они разошлись, второе поле подтягивается к тому, которое меняли. */
export function Period({
	value,
	defaultValue = emptyPeriod,
	onValueChange,
	kind = PeriodKind.Day,
	maxYears,
	min,
	max,
	step,
	disabled,
	readOnly,
	invalid,
	fromProps = {},
	toProps = {},
	className,
	...rest
}: PeriodProps) {
	const translate = useTranslate();
	const field = useContext(FieldContext);
	const { labelledBy } = useFieldControl(rest);
	const fromRef = useRef<HTMLInputElement>(null);
	const toRef = useRef<HTMLInputElement>(null);
	const mergedFromRef = useMergedRef(fromRef, fromProps.ref);
	const mergedToRef = useMergedRef(toRef, toProps.ref);

	const isSamePeriod = (first: PeriodValue, second: PeriodValue) => isSamePeriodEnd(first.from, second.from, kind)
		&& isSamePeriodEnd(first.to, second.to, kind);

	// о правке поле `Field` узнаёт от самих полей с датой
	const [period, setPeriod] = useControllableState({
		value,
		defaultValue,
		onValueChange,
		isEqual: isSamePeriod
	});

	const settle = (end: PeriodEnd, date: Date | null) => settlePeriod(
		{ ...period, [end]: date },
		end,
		{ kind, maxYears, min, max },
		(checked) => (checked === 'from' ? fromRef : toRef).current?.value.trim() === ''
	);

	const fillBlank = (end: PeriodEnd) => {
		const next = settle(end, null);

		if (!isSamePeriod(next, period)) {
			setPeriod(next);
			// значение самого поля не менялось, поэтому о правке оно не сообщило
			field?.onEdit();
		}
	};

	const common = { kind, min, max, step, disabled, readOnly, invalid };

	return (
		<div {...rest} role='group' aria-labelledby={labelledBy} className={cn(styles.root, className)}>
			<PeriodPicker
				aria-label={translate('periodStart')}
				{...fromProps}
				{...common}
				ref={mergedFromRef}
				className={cn(styles.field, fromProps.className)}
				value={period.from}
				onValueChange={(date) => {
					setPeriod(settle('from', date));
				}}
				onBlank={() => {
					fillBlank('from');
				}}
			/>
			<span aria-hidden>-</span>
			<PeriodPicker
				aria-label={translate('periodEnd')}
				{...toProps}
				{...common}
				ref={mergedToRef}
				className={cn(styles.field, toProps.className)}
				value={period.to}
				onValueChange={(date) => {
					setPeriod(settle('to', date));
				}}
				onBlank={() => {
					fillBlank('to');
				}}
			/>
		</div>
	);
}
