import styles from './password-input.module.scss';

import { useState } from 'react';

import { Icon } from '#components/icon';
import type { InputProps } from '#components/input';
import { eyeIcon, eyeSlashIcon } from '#icons';
import { InputBase } from '#internal/input-base';
import { useTranslate } from '#internal/kit-context';
import { useTextValue } from '#internal/use-controllable-value';

/** Пропсы те же, что у `Input`. Менеджеру паролей помогает `autoComplete`: `current-password` или `new-password`. */
export type PasswordInputProps = Omit<InputProps, 'type' | 'allow'>;

export function PasswordInput({
	value,
	defaultValue,
	onValueChange,
	disabled,
	...rest
}: PasswordInputProps) {
	const translate = useTranslate();
	const [text, setText] = useTextValue({ value, defaultValue, onValueChange });
	const [isVisible, setIsVisible] = useState(false);
	const toggleLabel = translate(isVisible ? 'hidePassword' : 'showPassword');

	return (
		<InputBase
			{...rest}
			disabled={disabled}
			type={isVisible ? 'text' : 'password'}
			text={text}
			onTextChange={setText}
			after={(
				<button
					type='button'
					className={styles.toggle}
					disabled={disabled}
					title={toggleLabel}
					aria-label={toggleLabel}
					// иначе нажатие забирает фокус у поля
					onMouseDown={(event) => {
						event.preventDefault();
					}}
					onClick={() => {
						setIsVisible(!isVisible);
					}}
				>
					<Icon icon={isVisible ? eyeSlashIcon : eyeIcon}/>
				</button>
			)}
		/>
	);
}
