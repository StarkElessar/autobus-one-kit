import styles from './field-frame.module.scss';

import { Icon } from '#components/icon';
import type { IconDefinition } from '#icons';

interface OpenButtonProps {
	icon: IconDefinition;
	label: string;
	isOpen: boolean;
	disabled: boolean;
	/** `id` того, что кнопка открывает. */
	popupId: string;
	onClick: () => void;
}

/** Кнопка в конце поля: показывает и прячет панель. Tab её обходит: фокус всё время в поле. */
export function OpenButton({
	icon,
	label,
	isOpen,
	disabled,
	popupId,
	onClick
}: OpenButtonProps) {
	return (
		<button
			type='button'
			tabIndex={-1}
			disabled={disabled}
			aria-label={label}
			aria-expanded={isOpen}
			aria-controls={isOpen ? popupId : undefined}
			data-open={isOpen || undefined}
			className={styles.arrow}
			onMouseDown={(event) => {
				// фокус остаётся в поле
				event.preventDefault();
			}}
			onClick={onClick}
		>
			<Icon icon={icon}/>
		</button>
	);
}
