import styles from './field.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, type CSSProperties, type ElementType, useContext, useId, useRef } from 'react';

import { FieldContext } from '#internal/field-context';
import { useLabelTag } from '#internal/kit-context';

/** Готовый HTML части поля не принимают: содержимое собирают они сами. */
export interface FieldRootProps extends Omit<ComponentPropsWithRef<'div'>, 'dangerouslySetInnerHTML'> {
	/** Подсвечивает все контролы внутри. Пустая строка, `null` и `undefined` значат «ошибки нет». */
	error?: string | null | undefined;
	/** Рисует звёздочку у подписи. Проверяет значение страница. */
	required?: boolean | undefined;
	/** Пользователь исправил значение, пока была ошибка: пора убрать её из `error`. */
	onErrorClear?: (() => void) | undefined;
	/** Ширина подписи в колонках из 12 для этой строки. Для всей формы её задаёт `--autobus-field-label-width`. */
	labelColumns?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | undefined;
}

function FieldRoot({
	error,
	required = false,
	onErrorClear,
	labelColumns,
	className,
	style,
	children,
	...rest
}: FieldRootProps) {
	const labelId = useId();
	const controlRef = useRef<HTMLDivElement>(null);

	const labelWidth = labelColumns && {
		'--autobus-field-label-width': `calc(100% * ${String(labelColumns)} / 12)`
	} as CSSProperties;

	const onEdit = () => {
		if (error) {
			onErrorClear?.();
		}
	};

	return (
		<div {...rest} className={cn(styles.root, className)} style={{ ...labelWidth, ...style }}>
			<FieldContext value={{ labelId, error: error ?? '', required, controlRef, onEdit }}>
				{children}
			</FieldContext>
		</div>
	);
}

/**
 * Скрытый и недоступный контрол фокус не примет, тогда очередь следующего. В группе вариантов первым идёт выбранный.
 * `data-affix` стоит на кнопке внутри рамки поля: подпись ведёт в само поле.
 */
const focusFirst = (place: Element | null | undefined) => {
	const controls = [...place?.querySelectorAll<HTMLElement>('input, textarea, button:not([data-affix])') ?? []];
	const findSelected = (control: Element) => {
		const group = control.matches('[type="radio"], [aria-pressed]') ? control.closest('[role="radiogroup"], [role="group"]') : null;

		return group?.querySelector<HTMLElement>('[type="radio"]:checked, [aria-pressed="true"]');
	};

	for (const control of controls.flatMap((item) => [findSelected(item) ?? item, item])) {
		control.focus();

		if (document.activeElement === control) {
			return;
		}
	}
};

/** `id` задаёт сам кит: по нему контрол находит свою подпись. */
export type FieldLabelProps = Omit<ComponentPropsWithRef<'span'>, 'id' | 'dangerouslySetInnerHTML'>;

function FieldLabel({
	className,
	onClick,
	children,
	...rest
}: FieldLabelProps) {
	const field = useContext(FieldContext);
	const Tag = useLabelTag() as ElementType;

	const handleClick: FieldLabelProps['onClick'] = (event) => {
		onClick?.(event);

		// ссылка и кнопка внутри подписи обрабатывают клик сами
		if ((event.target as Element).closest('a, button')) {
			return;
		}

		// у <label> браузер иначе нажал бы кнопку, которая лежит внутри подписи
		event.preventDefault();
		focusFirst(field?.controlRef.current);
	};

	return (
		<Tag
			{...rest}
			id={field?.labelId}
			className={cn(styles.label, className)}
			onClick={handleClick}
		>
			{children}
			{field?.required && <span className={styles.asterisk} aria-hidden>{'\u00a0*'}</span>}
		</Tag>
	);
}

export type FieldControlProps = Omit<ComponentPropsWithRef<'div'>, 'ref'>;

function FieldControl({ className, ...rest }: FieldControlProps) {
	const field = useContext(FieldContext);

	return <div {...rest} ref={field?.controlRef} className={cn(styles.control, className)}/>;
}

/** Текст берётся из `error` у `Field.Root`. */
export type FieldErrorProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'dangerouslySetInnerHTML'>;

function FieldError({ className, ...rest }: FieldErrorProps) {
	const field = useContext(FieldContext);

	return field?.error ? <div {...rest} className={cn(styles.error, className)}>{field.error}</div> : null;
}

/** Строка формы: подпись слева, контрол справа, под ним текст ошибки. Связывает их между собой. */
export const Field = {
	Root: FieldRoot,
	Label: FieldLabel,
	Control: FieldControl,
	Error: FieldError
};
