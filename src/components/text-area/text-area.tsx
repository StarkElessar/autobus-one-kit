import styles from './text-area.module.scss';
import frameStyles from '#internal/field-frame.module.scss';

import cn from 'classnames';
import type { ComponentPropsWithRef } from 'react';

import { useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import { useTextValue } from '#internal/use-controllable-value';

export const TextAreaResize = {
	/** Пользователь тянет поле за угол, меняется только высота. */
	Vertical: 'vertical',
	None: 'none'
} as const;

export type TextAreaResize = typeof TextAreaResize[keyof typeof TextAreaResize];

/** Принимает всё, что принимает `<textarea>`, включая `ref`. `className` уходит на рамку поля, остальное на `<textarea>`. */
export interface TextAreaProps extends Omit<ComponentPropsWithRef<'textarea'>, 'value' | 'defaultValue' | 'children'> {
	/** `null` показывается как пустое поле. */
	value?: string | null | undefined;
	defaultValue?: string | null | undefined;
	/** Срабатывает на каждое изменение текста. Пустое поле отдаёт `''`, перенос строки это `\n`. */
	onValueChange?: ((value: string) => void) | undefined;
	invalid?: boolean | undefined;
	/** @default 3 */
	rows?: number | undefined;
	/** @default 'vertical' */
	resize?: TextAreaResize | undefined;
}

export function TextArea({
	value,
	defaultValue,
	onValueChange,
	invalid: ownInvalid,
	rows = 3,
	resize = TextAreaResize.Vertical,
	className,
	placeholder,
	onInput,
	...rest
}: TextAreaProps) {
	const translate = useTranslate();
	const [text, setText] = useTextValue({ value, defaultValue, onValueChange });
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });

	return (
		<span className={cn(frameStyles.frame, className)} data-invalid={invalid || undefined}>
			<textarea
				{...rest}
				aria-labelledby={labelledBy}
				className={cn(frameStyles.control, styles.control)}
				data-resize={resize}
				placeholder={placeholder ?? translate('enterData')}
				rows={rows}
				value={text}
				onInput={(event) => {
					onInput?.(event);
					setText(event.currentTarget.value);
				}}
			/>
		</span>
	);
}
