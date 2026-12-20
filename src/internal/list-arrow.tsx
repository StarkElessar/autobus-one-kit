import { caretAltDownIcon } from '#icons';

import { useTranslate } from './kit-context';
import { OpenButton } from './open-button';

interface ListArrowProps {
	isOpen: boolean;
	disabled: boolean;
	listId: string;
	onClick: () => void;
}

/** Кнопка со стрелкой в конце поля: показывает и прячет список. */
export function ListArrow({ listId, ...rest }: ListArrowProps) {
	const translate = useTranslate();

	return (
		<OpenButton
			{...rest}
			icon={caretAltDownIcon}
			label={translate('showList')}
			popupId={listId}
		/>
	);
}
