import styles from './field-frame.module.scss';

import { Icon } from '#components/icon';
import { caretAltDownIcon } from '#icons';

import { useTranslate } from './kit-context';

interface ListArrowProps {
	isOpen: boolean;
	disabled: boolean;
	listId: string;
	onClick: () => void;
}

/** Кнопка со стрелкой в конце поля: показывает и прячет список. С клавиатуры это делает само поле. */
export function ListArrow({
	isOpen,
	disabled,
	listId,
	onClick
}: ListArrowProps) {
	const translate = useTranslate();

	return (
		<button
			type='button'
			tabIndex={-1}
			disabled={disabled}
			aria-label={translate('showList')}
			aria-expanded={isOpen}
			aria-controls={isOpen ? listId : undefined}
			data-open={isOpen || undefined}
			className={styles.arrow}
			onMouseDown={(event) => {
				// фокус остаётся в поле
				event.preventDefault();
			}}
			onClick={onClick}
		>
			<Icon icon={caretAltDownIcon}/>
		</button>
	);
}
