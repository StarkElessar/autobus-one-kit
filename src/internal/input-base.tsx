import styles from './field-frame.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, type ReactNode, useRef, useState } from 'react';

import { useFieldControl } from './field-context';
import { useTranslate } from './kit-context';
import { type Mask, useMask } from './use-mask';

export interface InputBaseProps extends Omit<ComponentPropsWithRef<'input'>, 'value' | 'defaultValue'> {
	/** Текст в поле как есть. Что он значит, решает компонент поверх основы. */
	text: string;
	onTextChange: (text: string) => void;
	invalid?: boolean | undefined;
	/** Правит текст во время набора. Объект держать стабильным. */
	mask?: Mask | null | undefined;
	/** Не отдавать незаконченное слово с экранной клавиатуры: маска правит его только в конце. */
	holdComposition?: boolean | undefined;
	/** Содержимое рамки слева от текста. */
	before?: ReactNode;
	/** Содержимое рамки справа от текста. */
	after?: ReactNode;
}

/** Основа всех однострочных полей: рамка, `<input>` и их состояния. `className` уходит на рамку, остальное на `<input>`. */
export function InputBase({
	text,
	onTextChange,
	invalid: ownInvalid,
	mask = null,
	holdComposition = false,
	before,
	after,
	className,
	placeholder,
	onInput,
	onCompositionEnd,
	...rest
}: InputBaseProps) {
	const translate = useTranslate();
	// иначе Ctrl+Z менял бы поле, которое стало только для чтения: отмену ведёт Maskito
	const maskRef = useMask(rest.readOnly ? null : mask);
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });
	/** Незаконченное слово и текст, поверх которого его набирают. Если страница этот текст сменила, слово отбрасывается. */
	const [composition, setComposition] = useState<{ word: string; over: string } | null>(null);
	const isComposingRef = useRef(false);

	const commit = (next: string) => {
		isComposingRef.current = false;
		setComposition(null);
		onTextChange(next);
	};

	return (
		<span ref={maskRef} className={cn(styles.frame, className)} data-invalid={invalid || undefined}>
			{before}
			<input
				{...rest}
				aria-labelledby={labelledBy}
				className={styles.control}
				placeholder={placeholder ?? translate('enterData')}
				value={composition?.over === text ? composition.word : text}
				onInput={(event) => {
					// до обработчика страницы: он может увести фокус, а при уходе поле фиксирует набранное
					if (mask && holdComposition && event.nativeEvent.isComposing) {
						isComposingRef.current = true;
						setComposition({ word: event.currentTarget.value, over: text });
					}
					else {
						commit(event.currentTarget.value);
					}

					onInput?.(event);
				}}
				onCompositionEnd={(event) => {
					// если маска поправила слово, оно уже ушло через onInput
					if (isComposingRef.current) {
						commit(event.currentTarget.value);
					}

					onCompositionEnd?.(event);
				}}
			/>
			{after}
		</span>
	);
}
