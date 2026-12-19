import { type ComponentPropsWithRef, type KeyboardEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { InputBase } from '#internal/input-base';
import { useNumberFormat } from '#internal/kit-context';
import {
	commitNumber,
	countFraction,
	formatNumber,
	maxDigits,
	type NumberFormat,
	parseShownNumber,
	stepNumber
} from '#internal/number/number';
import { numberMask, withoutSuffix } from '#internal/number/number-mask';
import { useControllableValue } from '#internal/use-controllable-value';

type NativeProps = Omit<ComponentPropsWithRef<'input'>, 'value' | 'defaultValue' | 'type' | 'min' | 'max' | 'step' | 'maxLength'>;

/** Принимает всё, что принимает `<input>`, включая `ref`. `className` уходит на рамку поля, остальное на `<input>`. */
export interface NumericInputProps extends NativeProps {
	/** `null` это пустое поле. */
	value?: number | null | undefined;
	defaultValue?: number | null | undefined;
	/** Срабатывает, когда число исправили и ушли с поля или нажали Enter, а не на каждой цифре. Пустое поле отдаёт `null`. */
	onValueChange?: ((value: number | null) => void) | undefined;
	/**
	 * Сколько знаков после запятой хранить и показывать.
	 * @default 0
	 */
	decimals?: number | undefined;
	/** Если набрать число за границей, после ухода с поля или Enter оно станет границей. Когда `min` не меньше нуля, минус не вводится. */
	min?: number | undefined;
	max?: number | undefined;
	/**
	 * На сколько меняют число стрелки вверх и вниз. Знаков после запятой не больше, чем `decimals`.
	 * @default 1
	 */
	step?: number | undefined;
	/**
	 * Пробелы между тысячами. Для года их отключают.
	 * @default true
	 */
	grouping?: boolean | undefined;
	/** Текст сразу после числа, например `' %'`. В пустом поле его нет. */
	suffix?: string | undefined;
	/** Знаки тысяч и дробной части, важнее заданных в `KitProvider`. */
	numberFormat?: NumberFormat | undefined;
	invalid?: boolean | undefined;
}

/** Набранное, пока число не зафиксировано. */
interface Draft {
	text: string;
	number: number | null;
	/** В каких знаках записан текст. */
	format: NumberFormat;
	suffix: string;
}

export function NumericInput({
	value,
	defaultValue = null,
	onValueChange,
	decimals = 0,
	min,
	max,
	step = 1,
	grouping = true,
	suffix = '',
	numberFormat,
	onKeyDown,
	onBlur,
	...rest
}: NumericInputProps) {
	const [number, setNumber] = useControllableValue({ value, defaultValue, onValueChange });
	const [draft, setDraft] = useState<Draft | null>(null);
	const [knownNumber, setKnownNumber] = useState(number);

	// страница поставила другое число: оно важнее набранного
	if (!Object.is(number, knownNumber)) {
		setKnownNumber(number);
		setDraft(null);
	}

	const kitFormat = useNumberFormat();
	const { group, decimal } = numberFormat ?? kitFormat;
	// формат в разметке это новый объект на каждом рендере, поэтому сравниваем содержимое
	const format = useMemo(() => ({ group, decimal }), [group, decimal]);

	const show = (shown: number) => formatNumber(shown, { decimals, grouping, numberFormat: format });
	const typed = draft ? draft.number : number;
	// пока набирали, страница могла сменить знаки или suffix: прежний текст в них не прочитать
	const isDraftShown = draft?.format === format && draft.suffix === suffix;
	const text = isDraftShown ? draft.text : typed === null ? '' : show(typed) + suffix;

	// у числа от страницы знаков бывает больше, а минус стоит вопреки границе: правка не должна их съесть
	const maxFraction = Math.max(decimals, number === null ? 0 : countFraction(number));
	const allowNegative = min === undefined || min < 0 || [number, typed].some((shown) => shown !== null && shown < 0);

	// новая маска подключает Maskito заново, и отмена забывает прошлое
	const mask = useMemo(
		() => numberMask({ maxFraction, allowNegative, grouping, format, suffix }),
		[maxFraction, allowNegative, grouping, format, suffix]
	);

	/** Черновик, который ещё не зафиксирован. В состоянии он виден только после перерисовки, а Enter и уход бывают до неё. */
	const pending = useRef<Draft | null>(null);

	// число сменилось, и черновик вместе с ним
	useLayoutEffect(() => {
		pending.current = null;
	}, [number]);

	const edit = (next: string) => {
		pending.current = { text: next, number: parseShownNumber(withoutSuffix(next, suffix), format), format, suffix };
		setDraft(pending.current);
	};

	const commit = () => {
		const edited = pending.current;

		pending.current = null;
		setDraft(null);

		// число, которое вернули обратно, не округляется: его не исправили
		if (edited && edited.number !== number) {
			setNumber(commitNumber(edited.number, { decimals, min, max }));
		}
	};

	const moveBy = (input: HTMLInputElement, delta: number) => {
		const next = stepNumber(typed, delta, { min, max });

		// лишнюю цифру маска срезала бы, и число стало бы в десять раз меньше
		if (Math.abs(next) < 10 ** maxDigits) {
			const shown = show(next);

			// событием, а не состоянием: так шаг попадает в историю Maskito и отменяется по Ctrl+Z
			input.value = shown + suffix;
			input.setSelectionRange(shown.length, shown.length);
			input.dispatchEvent(new InputEvent('input', { bubbles: true }));
		}
	};

	const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
		// в IME этими клавишами выбирают и заканчивают слово
		if (event.nativeEvent.isComposing) {
			return;
		}

		// до отправки формы, чтобы она увидела новое число
		if (event.key === 'Enter') {
			commit();
		}

		const hasModifier = event.shiftKey || event.altKey || event.ctrlKey || event.metaKey;

		// с Shift и другими клавишами стрелки двигают курсор и выделяют текст
		if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && !hasModifier && !rest.readOnly) {
			event.preventDefault();
			moveBy(event.currentTarget, event.key === 'ArrowUp' ? step : -step);
		}
	};

	return (
		<InputBase
			// на цифровой клавиатуре iPhone нет минуса
			inputMode={allowNegative ? undefined : maxFraction > 0 ? 'decimal' : 'numeric'}
			{...rest}
			type='text'
			mask={mask}
			text={text}
			onTextChange={edit}
			onKeyDown={(event) => {
				handleKey(event);
				onKeyDown?.(event);
			}}
			onBlur={(event) => {
				commit();
				onBlur?.(event);
			}}
		/>
	);
}
