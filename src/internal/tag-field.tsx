import frameStyles from './field-frame.module.scss';
import styles from './tag-field.module.scss';

import cn from 'classnames';
import type { ComponentPropsWithRef, CSSProperties, KeyboardEvent, ReactNode, RefObject } from 'react';

import { Icon } from '#components/icon';
import { chevronDownIcon, xCircleIcon } from '#icons';

import { useFieldControl } from './field-context';
import { useTranslate } from './kit-context';
import type { ListEntry } from './list';
import { useMergedRef } from './use-merged-ref';

export interface TagFieldProps<T> extends Omit<ComponentPropsWithRef<'input'>, 'value' | 'defaultValue' | 'type' | 'onChange'> {
	frameRef: RefObject<HTMLSpanElement | null>;
	controlRef: RefObject<HTMLInputElement | null>;
	/** Выбранное одной строкой. Пусто: ничего не выбрано. */
	summary: string;
	/** Плашка на каждый пункт вместо одной строки, поле растёт вниз. */
	chips: ListEntry<T>[] | null;
	isEmpty: boolean;
	isOpen: boolean;
	/** Набранное. */
	query: string | null;
	onQueryChange: (query: string) => void;
	/** Клавиши списка. */
	onListKey: (event: KeyboardEvent) => void;
	onRemove: (entry: ListEntry<T>) => void;
	/** Backspace в пустом поиске. */
	onClear: () => void;
	onShow: () => void;
	onHide: () => void;
	invalid?: boolean | undefined;
	style?: CSSProperties | undefined;
	/** Список под полем. */
	children: ReactNode;
}

/** Рамка поля, где выбирают несколько пунктов: выбранное строкой или плашками и `<input>` для поиска. */
export function TagField<T>({
	frameRef,
	controlRef,
	summary,
	chips,
	isEmpty,
	isOpen,
	query,
	onQueryChange,
	onListKey,
	onRemove,
	onClear,
	onShow,
	onHide,
	invalid: ownInvalid,
	readOnly = false,
	placeholder,
	className,
	style,
	children,
	onKeyDown,
	ref,
	...rest
}: TagFieldProps<T>) {
	const translate = useTranslate();
	const mergedRef = useMergedRef(controlRef, ref);
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });

	return (
		<span
			ref={frameRef}
			className={cn(frameStyles.frame, styles.root, className)}
			style={style}
			data-invalid={invalid || undefined}
			data-grow={chips !== null || undefined}
			data-filled={!isEmpty || undefined}
			data-searching={Boolean(query) || undefined}
			onMouseDown={(event) => {
				// плашки и место между ними фокус у поля не забирают
				// а в поле только для чтения выбранное можно выделить и скопировать
				if (event.target !== controlRef.current && !readOnly) {
					event.preventDefault();
				}
			}}
			onClick={({ target }) => {
				// фокус снял бы выделение
				if (readOnly) {
					return;
				}

				controlRef.current?.focus({ preventScroll: true });

				// плашка убрана, список при этом не открывается
				if ((target as Element).closest('button')) {
					return;
				}

				(isOpen && (target as Element).closest('[data-summary]') ? onHide : onShow)();
			}}
		>
			{!isEmpty && !chips && (
				<span className={styles.tag} data-summary>
					<span className={styles.text}>{summary}</span>
					<Icon icon={chevronDownIcon}/>
				</span>
			)}
			{chips?.map((entry) => (
				<span key={entry.id} className={styles.tag}>
					{!entry.disabled && (
						<button
							type='button'
							tabIndex={-1}
							data-affix
							disabled={rest.disabled === true || readOnly}
							aria-label={translate('remove', { name: entry.text })}
							className={styles.remove}
							onClick={() => {
								onRemove(entry);
							}}
						>
							<Icon icon={xCircleIcon}/>
						</button>
					)}
					<span className={styles.text}>{entry.text}</span>
				</span>
			))}
			<input
				autoComplete='off'
				spellCheck={false}
				aria-description={summary || undefined}
				{...rest}
				ref={mergedRef}
				type='text'
				readOnly={readOnly}
				aria-labelledby={labelledBy}
				className={frameStyles.control}
				placeholder={isEmpty ? placeholder ?? translate('noSelected') : undefined}
				value={query ?? ''}
				onChange={(event) => {
					onQueryChange(event.currentTarget.value);
				}}
				onKeyDown={(event) => {
					// зажатая клавиша стирает набранное, а на выбранном останавливается
					if (event.key === 'Backspace' && !query && !event.repeat && !readOnly) {
						onClear();
					}

					onListKey(event);
					onKeyDown?.(event);
				}}
			/>
			{children}
		</span>
	);
}
