import styles from './check-base.module.scss';

import cn from 'classnames';
import { Children, type ComponentPropsWithRef, type ElementType, type MouseEvent, useId } from 'react';

import { useFieldControl } from './field-context';
import { useLabelTag } from './kit-context';

export interface CheckBaseProps extends Omit<ComponentPropsWithRef<'input'>, 'dangerouslySetInnerHTML'> {
	type: 'checkbox' | 'radio';
	invalid?: boolean | undefined;
}

/**
 * Основа флажка и радио: сам `<input>`, который браузер рисует по стилям кита, и подпись.
 * `className` уходит на обёртку, остальное на `<input>`.
 */
export function CheckBase({
	invalid: ownInvalid,
	className,
	children,
	...rest
}: CheckBaseProps) {
	const Caption = useLabelTag() as ElementType;
	const captionId = useId();
	// toArray отбрасывает false и null, поэтому {isWide && 'Подпись'} тоже считается пустой подписью
	const hasCaption = Children.toArray(children).some((child) => child !== '');
	const { invalid, labelledBy } = useFieldControl({
		...rest,
		'invalid': ownInvalid,
		'aria-labelledby': rest['aria-labelledby'] ?? (hasCaption && rest['aria-label'] === undefined ? captionId : undefined)
	});

	// <input> стоит рядом с подписью, а не внутри: иначе с тегом label один клик переключил бы дважды
	const handleClick = (event: MouseEvent<HTMLElement>) => {
		if ((event.target as Element).closest('a, button, input, textarea, select')) {
			return;
		}

		const input = event.currentTarget.previousElementSibling as HTMLInputElement;

		// у <label> браузер иначе перевёл бы фокус в поле, которое лежит внутри подписи
		event.preventDefault();
		input.focus();
		input.click();
	};

	return (
		<span className={cn(styles.root, className)} data-check-control data-invalid={invalid || undefined}>
			<input {...rest} aria-labelledby={labelledBy} className={styles.mark}/>
			{hasCaption && <Caption id={captionId} className={styles.caption} onClick={handleClick}>{children}</Caption>}
		</span>
	);
}
