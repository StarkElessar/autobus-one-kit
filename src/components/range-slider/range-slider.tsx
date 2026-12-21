import { type ComponentPropsWithRef } from 'react';

import { SliderBase, type SliderCommonProps } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import { useControllableValue } from '#internal/use-controllable-value';

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'defaultValue' | 'onChange' | 'children' | 'dangerouslySetInnerHTML'>;

export type RangeValue = readonly [number, number];

export interface RangeSliderProps extends NativeProps, SliderCommonProps {
	value?: RangeValue | undefined;
	defaultValue?: RangeValue | undefined;
	onValueChange?: ((value: [number, number]) => void) | undefined;
	onValueCommit?: ((value: [number, number]) => void) | undefined;
}

export function RangeSlider({
	value,
	defaultValue,
	onValueChange,
	onValueCommit,
	min = 0,
	max = 100,
	step = 1,
	largeStep,
	disabled,
	readOnly,
	invalid: ownInvalid,
	formatValue,
	className,
	...rest
}: RangeSliderProps) {
	const translate = useTranslate();
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });
	const fallback: RangeValue = [min, max];
	const [current, setCurrent] = useControllableValue<RangeValue>({
		value,
		defaultValue: defaultValue ?? fallback,
		onValueChange: onValueChange
			? (next) => {
				onValueChange([next[0], next[1]]);
			}
			: undefined,
		isEqual: (first, second) => first[0] === second[0] && first[1] === second[1]
	});

	const change = (next: readonly number[]) => {
		setCurrent([next[0] ?? min, next[1] ?? max]);
	};

	const commit = (next: readonly number[]) => {
		onValueCommit?.([next[0] ?? min, next[1] ?? max]);
	};

	return (
		<SliderBase
			{...rest}
			values={current}
			onChange={change}
			onCommit={commit}
			min={min}
			max={max}
			step={step}
			largeStep={largeStep}
			disabled={disabled}
			readOnly={readOnly}
			invalid={invalid}
			formatValue={formatValue}
			handleLabels={[translate('rangeStart'), translate('rangeEnd')]}
			firstHandleLabelledBy={labelledBy}
			className={className}
		/>
	);
}
