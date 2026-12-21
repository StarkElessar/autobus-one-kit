import styles from './slider-base.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';

import { countFraction, roundNumber } from './number/number';
import { useMergedRef } from './use-merged-ref';

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'defaultValue' | 'onChange' | 'children' | 'dangerouslySetInnerHTML'>;

export interface SliderCommonProps {
	/** @default 0 */
	min?: number | undefined;
	/** @default 100 */
	max?: number | undefined;
	/** @default 1 */
	step?: number | undefined;
	/** @default step * 10 */
	largeStep?: number | undefined;
	disabled?: boolean | undefined;
	readOnly?: boolean | undefined;
	invalid?: boolean | undefined;
	/** Текст в подсказке и aria-valuetext. По умолчанию число как есть. */
	formatValue?: ((value: number) => string) | undefined;
}

export interface SliderBaseProps extends NativeProps {
	values: readonly number[];
	onChange: (values: readonly number[]) => void;
	onCommit: (values: readonly number[]) => void;
	min: number;
	max: number;
	step: number;
	largeStep?: number | undefined;
	disabled?: boolean | undefined;
	readOnly?: boolean | undefined;
	invalid?: boolean | undefined;
	formatValue?: ((value: number) => string) | undefined;
	handleLabels: readonly (string | undefined)[];
	firstHandleLabelledBy?: string | undefined;
}

interface DragSession {
	pointerId: number;
	index: number;
	values: readonly number[];
	changed: boolean;
	startClientX: number;
}

/** Число на шаге от min. Считаем в целых шагах, чтобы 0.5 + 0.01 не давало хвост. */
function snapValue(raw: number, min: number, max: number, step: number): number {
	if (!Number.isFinite(raw) || !(step > 0) || max <= min) {
		return min;
	}

	const clamped = Math.min(Math.max(raw, min), max);
	const steps = Math.round((clamped - min) / step);
	const decimals = Math.max(countFraction(min), countFraction(step));
	const snapped = roundNumber(min + steps * step, decimals);

	if (snapped < min) {
		return min;
	}

	return snapped > max ? max : snapped;
}

/** Значения для показа: пара всегда от меньшего к большему. */
function displayValues(values: readonly number[], min: number, max: number, step: number): readonly number[] {
	if (values.length < 2) {
		return [snapValue(values[0] ?? min, min, max, step)];
	}

	const first = snapValue(values[0] ?? min, min, max, step);
	const second = snapValue(values[1] ?? max, min, max, step);

	return first <= second ? [first, second] : [second, first];
}

function sameValues(first: readonly number[], second: readonly number[]): boolean {
	return first.length === second.length && first.every((value, index) => value === second[index]);
}

/** Новое значение ручки: она упирается в соседнюю и не обгоняет её. */
function moveValue(
	values: readonly number[],
	index: number,
	raw: number,
	min: number,
	max: number,
	step: number
): readonly number[] {
	const snapped = snapValue(raw, min, max, step);
	const lower = index === 0 ? min : values[0] ?? min;
	const upper = index === values.length - 1 ? max : values[1] ?? max;
	const next = Math.min(Math.max(snapped, lower), upper);
	const nextValues = [...values];

	nextValues[index] = next;

	return nextValues;
}

function percentOf(value: number, min: number, max: number): number {
	if (max <= min) {
		return 0;
	}

	return Math.min(Math.max((value - min) / (max - min), 0), 1) * 100;
}

/** Место ручки: дорожка отступает на полручки от краёв, чтобы ручки на краях не вылезали за ползунок. */
function positionOf(value: number, min: number, max: number): string {
	const fraction = percentOf(value, min, max) / 100;

	return `calc(var(--autobus-slider-handle-size) / 2 + (100% - var(--autobus-slider-handle-size)) * ${String(fraction)})`;
}

export function SliderBase({
	values,
	onChange,
	onCommit,
	min,
	max,
	step,
	largeStep,
	disabled = false,
	readOnly = false,
	invalid = false,
	formatValue,
	handleLabels,
	firstHandleLabelledBy,
	className,
	role,
	ref,
	...rest
}: SliderBaseProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const mergedRef = useMergedRef(rootRef, ref);
	const trackRef = useRef<HTMLDivElement>(null);
	const dragRef = useRef<DragSession | null>(null);
	const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
	const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
	const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
	const [fieldsetDisabled, setFieldsetDisabled] = useState(false);
	const [wasBlocked, setWasBlocked] = useState(disabled || readOnly);

	const shown = displayValues(values, min, max, step);
	const shownRef = useRef(shown);
	const shownStart = shown[0] ?? min;
	const shownEnd = shown[1];
	const bigStep = largeStep ?? roundNumber(step * 10, Math.max(countFraction(min), countFraction(step)));
	const isRange = shown.length > 1;
	const isDisabled = disabled || fieldsetDisabled;
	const isBlocked = isDisabled || readOnly;

	if (isBlocked !== wasBlocked) {
		setWasBlocked(isBlocked);

		if (isBlocked) {
			setDraggingIndex(null);
		}
	}

	const tooltipIndex = draggingIndex ?? focusedIndex ?? hoveredIndex;
	const format = (value: number) => (formatValue ? formatValue(value) : String(value));

	const isBlockedNow = () => disabled || readOnly || Boolean(rootRef.current?.closest('fieldset:disabled'));

	const focusHandle = (index: number) => {
		rootRef.current?.querySelectorAll<HTMLElement>('[role="slider"]')[index]?.focus({ preventScroll: true });
	};

	const valueFromPointer = (clientX: number): number | null => {
		const rect = trackRef.current?.getBoundingClientRect();

		if (!rect) {
			return null;
		}

		if (rect.width <= 0) {
			return min;
		}

		const fraction = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);

		return min + fraction * (max - min);
	};

	const applyDrag = (session: DragSession, raw: number, clientX: number) => {
		const [first, second] = session.values;

		// ручки сошлись: двигается та, в сторону которой тянется указатель от точки нажатия, иначе у края их не развести
		if (!session.changed && first !== undefined && first === second) {
			const previousIndex = session.index;

			if (clientX < session.startClientX) {
				session.index = 0;
			}
			else if (clientX > session.startClientX) {
				session.index = 1;
			}
			else {
				session.index = raw > first ? 1 : 0;
			}

			setDraggingIndex(session.index);

			if (session.index !== previousIndex) {
				focusHandle(session.index);
			}
		}

		const next = moveValue(session.values, session.index, raw, min, max, step);

		if (sameValues(next, session.values)) {
			return;
		}

		session.values = next;
		session.changed = true;
		shownRef.current = next;
		onChange(next);
	};

	const startDrag = (event: PointerEvent<HTMLDivElement>, index: number, raw: number | null) => {
		if (isBlockedNow() || dragRef.current) {
			return;
		}

		if (event.pointerType === 'mouse' && event.button !== 0) {
			return;
		}

		// синтетические события тестов не имеют активного указателя
		try {
			event.currentTarget.setPointerCapture(event.pointerId);
		}
		catch {
			// без захвата дальше работают обычные всплывающие pointer-события
		}

		const session: DragSession = {
			pointerId: event.pointerId,
			index,
			values: shownRef.current,
			changed: false,
			startClientX: event.clientX
		};

		dragRef.current = session;
		setDraggingIndex(index);

		if (raw !== null) {
			applyDrag(session, raw, event.clientX);
		}
	};

	// нажатие на ручку её не сдвигает: значение меняется, только когда её потянули
	const handleHandlePointerDown = (event: PointerEvent<HTMLDivElement>, index: number) => {
		startDrag(event, index, null);
	};

	const handleTrackPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		const raw = valueFromPointer(event.clientX);

		if (raw === null) {
			return;
		}

		const current = shownRef.current;
		const snapped = snapValue(raw, min, max, step);
		const first = current[0] ?? min;
		const second = current[1] ?? max;
		const index = isRange && Math.abs(snapped - second) < Math.abs(snapped - first) ? 1 : 0;

		startDrag(event, index, raw);
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const session = dragRef.current;

		if (!session || session.pointerId !== event.pointerId) {
			return;
		}

		if (isBlockedNow()) {
			dragRef.current = null;
			setDraggingIndex(null);

			return;
		}

		const raw = valueFromPointer(event.clientX);

		if (raw !== null) {
			applyDrag(session, raw, event.clientX);
		}
	};

	const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
		const session = dragRef.current;

		if (!session || session.pointerId !== event.pointerId) {
			return;
		}

		dragRef.current = null;
		setDraggingIndex(null);

		if (isBlockedNow()) {
			return;
		}

		if (session.changed) {
			onCommit(session.values);
		}
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
		const current = shownRef.current;
		const value = current[index] ?? min;
		let target: number;

		switch (event.key) {
			case 'ArrowRight':
			case 'ArrowUp': {
				target = value + step;
				break;
			}
			case 'ArrowLeft':
			case 'ArrowDown': {
				target = value - step;
				break;
			}
			case 'PageUp': {
				target = value + bigStep;
				break;
			}
			case 'PageDown': {
				target = value - bigStep;
				break;
			}
			case 'Home': {
				target = min;
				break;
			}
			case 'End': {
				target = max;
				break;
			}
			default: {
				return;
			}
		}

		event.preventDefault();

		if (isBlockedNow()) {
			return;
		}

		const next = moveValue(current, index, target, min, max, step);

		if (sameValues(next, current)) {
			return;
		}

		shownRef.current = next;
		onChange(next);
		onCommit(next);
	};

	const startPercent = isRange ? percentOf(shown[0] ?? min, min, max) : 0;
	const endPercent = percentOf(shown[shown.length - 1] ?? min, min, max);
	const tooltipValue = tooltipIndex === null ? undefined : shown[tooltipIndex];

	// после внешней смены значения клавиши и начатая сессия должны считать от нового показа
	// зависимости числа, а не массив: обычный рендер без смены значения сессию не трогает
	useEffect(
		() => {
			const next = shownEnd === undefined ? [shownStart] : [shownStart, shownEnd];
			const session = dragRef.current;

			shownRef.current = next;

			if (session && !sameValues(session.values, next)) {
				session.values = next;
				session.changed = false;
			}
		},
		[shownStart, shownEnd]
	);

	// fieldset блокирует ручки без перерисовки ползунка
	useEffect(
		() => {
			const root = rootRef.current;

			if (!root) {
				return;
			}

			const update = () => {
				setFieldsetDisabled(Boolean(root.closest('fieldset:disabled')));
			};
			const observer = new MutationObserver(update);

			observer.observe(document, { subtree: true, attributeFilter: ['disabled'] });
			update();

			return () => {
				observer.disconnect();
			};
		},
		[]
	);

	// ручки стали недоступны во время перетаскивания: сессия закрывается без commit
	useEffect(
		() => {
			if (isBlocked) {
				dragRef.current = null;
			}
		},
		[isBlocked]
	);

	return (
		<div
			{...rest}
			ref={mergedRef}
			role={isRange ? 'group' : role}
			className={cn(styles.root, className)}
			data-disabled={isDisabled || undefined}
			data-invalid={invalid || undefined}
			onPointerMove={handlePointerMove}
			onPointerUp={handlePointerUp}
			onPointerCancel={handlePointerUp}
		>
			<div
				ref={trackRef}
				className={styles.track}
				data-slider-track
				onPointerDown={handleTrackPointerDown}
			>
				<div
					className={styles.selection}
					data-slider-selection
					style={{
						left: `${String(startPercent)}%`,
						width: `${String(endPercent - startPercent)}%`
					}}
				/>
			</div>
			{shown.map((value, index) => (
				<div
					key={index}
					role='slider'
					tabIndex={isDisabled ? -1 : 0}
					className={styles.handle}
					style={{ left: positionOf(value, min, max) }}
					aria-valuemin={min}
					aria-valuemax={max}
					aria-valuenow={value}
					aria-valuetext={format(value)}
					aria-orientation='horizontal'
					aria-disabled={isDisabled || undefined}
					aria-readonly={readOnly || undefined}
					aria-label={handleLabels[index]}
					aria-labelledby={index === 0 ? firstHandleLabelledBy : undefined}
					onPointerDown={(event) => {
						handleHandlePointerDown(event, index);
					}}
					onKeyDown={(event) => {
						handleKeyDown(event, index);
					}}
					onFocus={() => {
						setFocusedIndex(index);
					}}
					onBlur={() => {
						setFocusedIndex((current) => current === index ? null : current);
					}}
					onPointerEnter={() => {
						setHoveredIndex(index);
					}}
					onPointerLeave={() => {
						setHoveredIndex((current) => current === index ? null : current);
					}}
				/>
			))}
			{tooltipIndex !== null && tooltipValue !== undefined && (
				<div
					role='tooltip'
					className={styles.tooltip}
					style={{ left: positionOf(tooltipValue, min, max) }}
				>
					{format(tooltipValue)}
				</div>
			)}
		</div>
	);
}
