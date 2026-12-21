import styles from './color-picker.module.scss';
import frameStyles from '#internal/field-frame.module.scss';

import cn from 'classnames';
import {
	type ComponentPropsWithRef,
	type KeyboardEvent,
	type MouseEvent,
	useContext,
	useLayoutEffect,
	useRef,
	useState
} from 'react';
import { flushSync } from 'react-dom';

import { Icon } from '#components/icon';
import { caretAltDownIcon } from '#icons';
import { Popup, PopupCloseReason } from '#internal';
import { FieldContext, useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import { useControllableValue } from '#internal/use-controllable-value';
import { useDropDown } from '#internal/use-drop-down';
import { useMergedRef } from '#internal/use-merged-ref';

import { defaultPalette, toHex } from './color';
import { ColorEditor } from './color-editor';
import { ColorPreview } from './color-swatch';

type NativeProps = Omit<
	ComponentPropsWithRef<'button'>,
	'value' | 'defaultValue' | 'type' | 'role' | 'name' | 'children' | 'dangerouslySetInnerHTML' | `form${string}`
>;

export type ColorView = 'gradient' | 'palette';
export type ColorPaletteItem = string | { value: string; label: string };

export interface ColorPickerProps extends NativeProps {
	/** Читается через `toHex`, неверное значение это `null`. */
	value?: string | null | undefined;
	defaultValue?: string | null | undefined;
	/** `'#rrggbb'` или `null`. */
	onValueChange?: ((value: string | null) => void) | undefined;
	/** @default true */
	buttons?: boolean | undefined;
	/** @default ['gradient', 'palette'] */
	views?: readonly ColorView[] | undefined;
	/** @default defaultPalette */
	palette?: readonly ColorPaletteItem[] | undefined;
	/** @default 10 */
	paletteColumns?: number | undefined;
	/** Прячет кнопку «Очистить» вместе с `required` из `Field`. */
	required?: boolean | undefined;
	readOnly?: boolean | undefined;
	invalid?: boolean | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
}

const defaultViews: readonly ColorView[] = ['gradient', 'palette'];

/** Поле с образцом цвета и панель выбора под ним. */
export function ColorPicker({
	value: ownValue,
	defaultValue = null,
	onValueChange,
	buttons = true,
	views = defaultViews,
	palette = defaultPalette,
	paletteColumns = 10,
	required = false,
	readOnly = false,
	invalid: ownInvalid,
	onOpenChange,
	className,
	style,
	onClick,
	onKeyDown,
	ref,
	...rest
}: ColorPickerProps) {
	const translate = useTranslate();
	const field = useContext(FieldContext);
	const frameRef = useRef<HTMLSpanElement>(null);
	const controlRef = useRef<HTMLButtonElement>(null);
	const mergedRef = useMergedRef(controlRef, ref);
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });
	const [rawValue, setValue] = useControllableValue<string | null>({
		value: ownValue,
		defaultValue,
		onValueChange,
		isEqual: (first, second) => toHex(first) === toHex(second)
	});
	const value = toHex(rawValue);
	const [draft, setDraft] = useState<string | null>(value);
	const draftRef = useRef<string | null>(value);
	const [previous, setPrevious] = useState<string | null>(value);
	const { isOpen, open, close } = useDropDown({ controlRef, readOnly, onOpenChange });
	const [knownValue, setKnownValue] = useState(value);
	const [resetCount, setResetCount] = useState(0);

	// страница поставила другое значение: оно важнее черновика
	if (value !== knownValue) {
		setKnownValue(value);

		if (isOpen) {
			setDraft(value);
			setPrevious(value);
			// черновик мог уже совпадать с новым цветом, а недописанное в полях всё равно надо сбросить
			setResetCount(resetCount + 1);
		}
	}

	const viewList = views.length > 0 ? views : defaultViews;
	const clearable = !required && !field?.required;
	const ownLabel = rest['aria-label'];
	const buttonLabel = labelledBy === undefined ? ownLabel ?? translate('showColorPicker') : undefined;

	const changeDraft = (next: string | null) => {
		draftRef.current = next;
		setDraft(next);
	};

	const show = () => {
		if (open()) {
			changeDraft(value);
			setPrevious(value);
		}
	};

	const focusField = () => {
		controlRef.current?.focus({ preventScroll: true });
	};

	const apply = (next: string | null) => {
		// тот же цвет второй раз наружу не уходит (CP-18)
		setValue(next);
		close();
		focusField();
	};

	const cancel = () => {
		if (close()) {
			focusField();
		}
	};

	const handleClose = (reason: PopupCloseReason) => {
		if (reason === PopupCloseReason.Escape) {
			cancel();
			return;
		}

		if (reason === PopupCloseReason.Outside) {
			if (!buttons) {
				const active = document.activeElement;

				if (active instanceof HTMLElement && active !== controlRef.current && frameRef.current?.contains(active)) {
					flushSync(() => {
						active.blur();
					});
				}

				setValue(draftRef.current);
			}
			close();
			return;
		}

		close();
	};

	const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
		// Safari по клику кнопку не фокусирует
		event.currentTarget.focus({ preventScroll: true });

		if (isOpen) {
			close();
		}
		else {
			show();
		}

		onClick?.(event);
	};

	const handleKey = (event: KeyboardEvent<HTMLButtonElement>) => {
		const { key, altKey, ctrlKey, metaKey } = event;

		if (readOnly || ctrlKey || metaKey) {
			return;
		}

		if (altKey && key === 'ArrowDown') {
			event.preventDefault();
			show();
		}
		else if (altKey && key === 'ArrowUp') {
			event.preventDefault();
			cancel();
		}
		else if (key === 'ArrowDown') {
			event.preventDefault();
			show();
		}

		onKeyDown?.(event);
	};

	useLayoutEffect(
		() => {
			draftRef.current = draft;
		},
		[draft]
	);

	return (
		<span
			ref={frameRef}
			className={cn(frameStyles.frame, styles.frame, className)}
			style={style}
			data-invalid={invalid || undefined}
		>
			<button
				{...rest}
				ref={mergedRef}
				type='button'
				aria-label={buttonLabel}
				aria-labelledby={labelledBy}
				aria-haspopup='dialog'
				aria-expanded={isOpen}
				aria-readonly={readOnly || undefined}
				className={cn(frameStyles.picker, styles.picker)}
				onClick={handleClick}
				onKeyDown={handleKey}
			>
				<ColorPreview value={value} className={styles.fieldSample}/>
				<span className={frameStyles.arrow} data-open={isOpen || undefined}>
					<Icon icon={caretAltDownIcon}/>
				</span>
			</button>
			{isOpen && (
				<Popup
					anchor={frameRef}
					look='menu'
					isTabInside
					className={styles.popup}
					onClose={handleClose}
				>
					<ColorEditor
						draft={draft}
						previous={previous}
						views={viewList}
						palette={palette}
						paletteColumns={paletteColumns}
						buttons={buttons}
						clearable={clearable}
						resetKey={resetCount}
						onDraftChange={changeDraft}
						onApply={apply}
						onCancel={cancel}
					/>
				</Popup>
			)}
		</span>
	);
}
