import styles from './form.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, useEffect, useRef } from 'react';

import { useMergedRef } from '#internal/use-merged-ref';

import { formParts } from './form-parts';
import type { FormApi } from './use-form';

/** Отправку и проверку браузера форма берёт на себя. */
export interface FormProps<T> extends Omit<ComponentPropsWithRef<'form'>, 'onSubmit' | 'noValidate' | 'dangerouslySetInnerHTML'> {
	form: FormApi<T>;
}

/**
 * `<form>`: Enter в однострочном поле и кнопка `type="submit"` сохраняют. Пока идёт сохранение, всё внутри недоступно.
 * Браузер сам не проверяет: неверный текст контролов форма видит и так.
 */
export function Form<T>({
	form,
	className,
	ref,
	children,
	...rest
}: FormProps<T>) {
	const ownRef = useRef<HTMLFormElement>(null);
	const mergedRef = useMergedRef(ownRef, ref);

	// Ошибка под полем гаснет или появляется, когда с поля уходят, и сдвигает кнопку до отпускания мыши:
	// браузер тогда не присылает click. Отпустили там, где кнопка была при нажатии, значит, нажимали её.
	// Слушает документ: кнопка может стоять вне формы и ссылаться на неё через атрибут form
	useEffect(
		() => {
			const watchPress = (press: PointerEvent) => {
				const button = press.target instanceof Element ? press.target.closest('button[type="submit"]') : null;

				// у касания click приходит по месту касания, сдвиг ему не мешает
				const isMousePress = press.pointerType === 'mouse' && press.button === 0;

				if (!isMousePress || !(button instanceof HTMLButtonElement) || button.form !== ownRef.current) {
					return;
				}

				const rect = button.getBoundingClientRect();
				let isClicked = false;
				const markClicked = () => {
					isClicked = true;
				};
				const stop = () => {
					document.removeEventListener('pointerup', release, true);
					document.removeEventListener('pointercancel', cancel, true);
				};
				const cancel = ({ pointerId }: PointerEvent) => {
					if (pointerId === press.pointerId) {
						stop();
						button.removeEventListener('click', markClicked, true);
					}
				};
				const release = ({ pointerId, clientX, clientY }: PointerEvent) => {
					if (pointerId !== press.pointerId) {
						return;
					}

					stop();
					setTimeout(() => {
						button.removeEventListener('click', markClicked, true);

						const isOnButton = clientX >= rect.left && clientX <= rect.right
							&& clientY >= rect.top && clientY <= rect.bottom;

						// click, а не отправка формы: обработчики кнопки тоже должны сработать
						if (!isClicked && isOnButton && button.isConnected && !button.matches(':disabled')) {
							button.click();
						}
					});
				};

				button.addEventListener('click', markClicked, true);
				document.addEventListener('pointerup', release, true);
				document.addEventListener('pointercancel', cancel, true);
			};

			document.addEventListener('pointerdown', watchPress, true);

			return () => {
				document.removeEventListener('pointerdown', watchPress, true);
			};
		},
		[]
	);

	return (
		<form
			{...rest}
			ref={mergedRef}
			noValidate
			className={cn(styles.root, className)}
			onSubmit={(event) => {
				event.preventDefault();
				void form.save();
			}}
		>
			<fieldset className={styles.fieldset} disabled={form.isSaving}>{children}</fieldset>
		</form>
	);
}

export interface FormMessageProps<T> {
	form: FormApi<T>;
	className?: string | undefined;
}

/** Общая строка над кнопками: отказ сервера и ошибки полей, которых нет на экране. Когда показывать нечего, её нет. */
export function FormMessage<T>({ form, className }: FormMessageProps<T>) {
	const { messages } = form[formParts];

	return messages.length > 0 ? <div className={cn(styles.message, className)}>{messages.join('\n')}</div> : null;
}
