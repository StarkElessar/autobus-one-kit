import styles from '#internal/field-frame.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, type KeyboardEvent, useRef, useState } from 'react';

import { Icon } from '#components/icon';
import { caretAltDownIcon } from '#icons';
import { ListPopup } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import { type ListEntry, type ListId, simplifyText } from '#internal/list';
import { useDropDown } from '#internal/use-drop-down';
import type { IdOf, ItemSource } from '#internal/use-items';
import { useList } from '#internal/use-list';
import { useMergedRef } from '#internal/use-merged-ref';
import { useSelectedItem } from '#internal/use-selected-item';

/** Сколько помнится набранное, мс. */
const typingPause = 1000;

const noEntries: never[] = [];

type NativeProps = Omit<
	ComponentPropsWithRef<'button'>,
	'value' | 'defaultValue' | 'type' | 'role' | 'name' | 'children' | 'dangerouslySetInnerHTML' | `form${string}`
>;

/** `className` и `style` уходят на рамку поля, остальное на кнопку. */
export type DropDownListProps<T, Id extends ListId = IdOf<T>> = NativeProps & ItemSource<T, Id> & {
	/** Ключ выбранного пункта, `null` значит «ничего». */
	value?: NoInfer<Id> | null | undefined;
	defaultValue?: NoInfer<Id> | null | undefined;
	onValueChange?: ((value: NoInfer<Id>, item: T) => void) | undefined;
	/** Выбранный пункт, если среди `items` его может не быть. */
	selectedItem?: T | null | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
	/** Текст, пока ничего не выбрано. */
	placeholder?: string | undefined;
	readOnly?: boolean | undefined;
	invalid?: boolean | undefined;
};

/** Пункт, который начинается с набранного. Одна и та же буква ведёт каждый раз к следующему. */
const findByStart = <T,>(entries: ListEntry<T>[], typed: string, activeIndex: number): ListEntry<T> | undefined => {
	const isRepeated = typed === typed.charAt(0).repeat(typed.length);
	const query = simplifyText(isRepeated ? typed.charAt(0) : typed);
	const start = Math.max(0, isRepeated ? activeIndex + 1 : activeIndex);

	return [...entries.slice(start), ...entries.slice(0, start)]
		.find(({ text, disabled }) => !disabled && simplifyText(text).startsWith(query));
};

/** Выбор одного пункта из короткого списка, без поиска. */
export function DropDownList<T, Id extends ListId = IdOf<T>>({
	items,
	getId,
	getText,
	groupBy,
	isItemDisabled,
	renderItem,
	renderGroup,
	loading = false,
	value: ownValue,
	defaultValue = null,
	onValueChange,
	selectedItem,
	onOpenChange,
	placeholder,
	readOnly = false,
	invalid: ownInvalid,
	className,
	style,
	onClick,
	onKeyDown,
	onBlur,
	ref,
	...rest
}: DropDownListProps<T, Id>) {
	const translate = useTranslate();
	const frameRef = useRef<HTMLSpanElement>(null);
	const controlRef = useRef<HTMLButtonElement>(null);
	const mergedRef = useMergedRef(controlRef, ref);
	const typedRef = useRef({ text: '', time: -Infinity });
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });

	const { value, text, loadingText, entries, selected, select } = useSelectedItem<T>({
		items,
		getId,
		getText,
		groupBy,
		isItemDisabled,
		loading,
		value: ownValue,
		defaultValue,
		selectedItem,
		onSelect: (id, item) => {
			// выбор снимает только страница
			if (item !== null) {
				onValueChange?.(id as Id, item);
			}
		}
	});
	const list = useList({ entries: loading ? noEntries : entries, startFromFirst: true });
	const { isOpen, open, close, handleBlur } = useDropDown({ controlRef, readOnly, onOpenChange });
	const [knownValue, setKnownValue] = useState(value);

	// страница поставила другое значение: оно важнее отмеченного
	if (value !== knownValue) {
		setKnownValue(value);
		list.reset(value);
	}

	const show = () => {
		if (open()) {
			list.reset(value);
		}
	};

	const choose = (entry: ListEntry<T>) => {
		close();
		select(entry);
	};

	/** Ушли с поля: выбирает только то, до чего дошли клавишами. */
	const leave = () => {
		if (close() && list.isMoved && list.active) {
			select(list.active);
		}
	};

	const typeLetter = (letter: string, time: number) => {
		const typed = time - typedRef.current.time > typingPause ? letter : typedRef.current.text + letter;
		const entry = findByStart(list.entries, typed, isOpen ? list.activeIndex : list.entries.findIndex(({ id }) => id === value));

		typedRef.current = { text: typed, time };
		show();

		if (entry) {
			list.moveTo(entry.id);
		}
	};

	const handleKey = (event: KeyboardEvent) => {
		const { key, timeStamp, altKey, ctrlKey, metaKey } = event;

		if (readOnly || ctrlKey || metaKey) {
			return;
		}

		const isTyping = timeStamp - typedRef.current.time <= typingPause;

		if (altKey) {
			if (key === 'ArrowDown' || key === 'ArrowUp') {
				event.preventDefault();
				(key === 'ArrowDown' ? show : close)();
			}
		}
		else if (key.length === 1 && (key !== ' ' || isTyping && isOpen)) {
			event.preventDefault();
			typeLetter(key, timeStamp);
		}
		else if (isOpen && (key === 'Enter' || key === ' ')) {
			// иначе браузер нажмёт кнопку, и список откроется снова
			event.preventDefault();

			if (list.active) {
				choose(list.active);
			}
		}
		else if (isOpen) {
			list.handleKey(event, { edges: true });
		}
		else if (key === 'ArrowDown' || key === 'ArrowUp') {
			event.preventDefault();
			show();
		}
	};

	return (
		<span
			ref={frameRef}
			className={cn(styles.frame, className)}
			style={style}
			data-invalid={invalid || undefined}
		>
			<button
				{...rest}
				ref={mergedRef}
				type='button'
				role='combobox'
				aria-labelledby={labelledBy}
				aria-haspopup='listbox'
				aria-expanded={isOpen}
				aria-controls={isOpen ? list.domId : undefined}
				aria-activedescendant={isOpen ? list.activeDomId : undefined}
				aria-readonly={readOnly || undefined}
				className={styles.picker}
				onClick={(event) => {
					// Safari по клику кнопку не фокусирует
					event.currentTarget.focus({ preventScroll: true });
					(isOpen ? close : show)();
					onClick?.(event);
				}}
				onKeyDown={(event) => {
					handleKey(event);
					onKeyDown?.(event);
				}}
				onBlur={(event) => {
					handleBlur(event.currentTarget, leave);
					onBlur?.(event);
				}}
			>
				<span className={styles.text} data-placeholder={text === null || undefined}>
					{text ?? loadingText ?? placeholder ?? translate('chooseValue')}
				</span>
				<span className={styles.arrow} data-open={isOpen || undefined}>
					<Icon icon={caretAltDownIcon}/>
				</span>
			</button>
			{isOpen && (
				<ListPopup
					anchor={frameRef}
					list={list}
					selected={selected}
					empty={translate(loading ? 'loading' : 'noData')}
					aria-label={rest['aria-label']}
					aria-labelledby={labelledBy}
					renderItem={renderItem}
					renderGroup={renderGroup}
					onSelect={choose}
					onLeave={leave}
					onCancel={close}
				/>
			)}
		</span>
	);
}
