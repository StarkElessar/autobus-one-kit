import { type ComponentPropsWithRef } from 'react';

import { SliderBase, type SliderCommonProps } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { useControllableValue } from '#internal/use-controllable-value';

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'defaultValue' | 'onChange' | 'children' | 'dangerouslySetInnerHTML'>;

export interface SliderProps extends NativeProps, SliderCommonProps {
	value?: number | undefined;
	defaultValue?: number | undefined;
	onValueChange?: ((value: number) => void) | undefined;
	onValueCommit?: ((value: number) => void) | undefined;
}

export function Slider({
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
	'aria-label': ariaLabel,
	'aria-labelledby': ariaLabelledBy,
	className,
	...rest
}: SliderProps) {
	const { invalid, labelledBy } = useFieldControl({
		invalid: ownInvalid,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledBy
	});
	const [current, setCurrent] = useControllableValue<number>({
		value,
		defaultValue: defaultValue ?? min,
		onValueChange,
		isEqual: (first, second) => Object.is(first, second)
	});

	const change = (next: readonly number[]) => {
		setCurrent(next[0] ?? min);
	};

	const commit = (next: readonly number[]) => {
		onValueCommit?.(next[0] ?? min);
	};

	return (
		<SliderBase
			{...rest}
			values={[current]}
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
			handleLabels={[ariaLabel]}
			firstHandleLabelledBy={labelledBy}
			className={className}
		/>
	);
}
