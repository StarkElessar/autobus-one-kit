import { type ComponentPropsWithRef, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject, useRef } from 'react';

import { InputBase } from './input-base';
import { useMergedRef } from './use-merged-ref';
import type { TextDraft } from './use-text-draft';

/** Что поле с датой или временем принимает от `<input>`. */
export interface DateInputNativeProps extends Omit<
	ComponentPropsWithRef<'input'>,
	'value' | 'defaultValue' | 'type' | 'min' | 'max' | 'step' | 'maxLength' | 'children'
> {
	invalid?: boolean | undefined;
	style?: CSSProperties | undefined;
}

/** Рука сдвигает мышь и при обычном клике. Дальше этого числа пикселей уже выделяют текст. */
const clickTolerance = 5;

interface DateInputProps extends DateInputNativeProps {
	controlRef: RefObject<HTMLInputElement | null>;
	frameRef: RefObject<HTMLSpanElement | null>;
	draft: TextDraft;
	isOpen: boolean;
	onOpen: () => void;
	onClose: () => void;
	/** Клавиши открытой панели. `true`: клавиша была для неё. */
	onPanelKey?: ((event: KeyboardEvent<HTMLInputElement>) => boolean) | undefined;
	/** Кнопки и открытая панель. */
	after: ReactNode;
}

/** Поле, в котором набирают дату или время. Когда принять набранное и когда открыть панель, у всех таких полей одинаково. */
export function DateInput({
	controlRef,
	frameRef,
	draft,
	isOpen,
	onOpen,
	onClose,
	onPanelKey,
	after,
	invalid = false,
	style,
	onMouseDown,
	onClick,
	onFocus,
	onKeyDown,
	onBlur,
	ref,
	...rest
}: DateInputProps) {
	const mergedRef = useMergedRef(controlRef, ref);
	/** Где нажали мышь, если фокуса в поле до этого не было. */
	const pressedAtRef = useRef<number | null>(null);
	/** Переключились в другое окно: поле осталось активным, вернутся в него же. */
	const isAwayRef = useRef(false);

	const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
		// в IME этими клавишами выбирают и заканчивают слово
		if (event.nativeEvent.isComposing || onPanelKey?.(event) || event.key !== 'Enter') {
			return;
		}

		if (isOpen) {
			// поле стоит внутри формы страницы
			event.preventDefault();
			onClose();
		}

		// до отправки формы, чтобы она увидела новое значение
		draft.commit();
	};

	return (
		<InputBase
			autoComplete='off'
			spellCheck={false}
			{...rest}
			ref={mergedRef}
			type='text'
			frameRef={frameRef}
			frameStyle={style}
			invalid={invalid || draft.isInvalid}
			text={draft.text}
			onTextChange={draft.edit}
			onMouseDown={(event) => {
				pressedAtRef.current = document.activeElement === event.currentTarget ? null : event.clientX;
				onMouseDown?.(event);
			}}
			onClick={(event) => {
				if (pressedAtRef.current !== null && Math.abs(event.clientX - pressedAtRef.current) < clickTolerance) {
					event.currentTarget.select();
				}

				onOpen();
				onClick?.(event);
			}}
			onFocus={(event) => {
				if (!isAwayRef.current) {
					event.currentTarget.select();
				}

				isAwayRef.current = false;
				onFocus?.(event);
			}}
			onKeyDown={(event) => {
				handleKey(event);
				onKeyDown?.(event);
			}}
			onBlur={(event) => {
				isAwayRef.current = document.activeElement === event.currentTarget;

				if (!isAwayRef.current) {
					onClose();
					draft.commit();
				}

				onBlur?.(event);
			}}
			after={after}
		/>
	);
}
