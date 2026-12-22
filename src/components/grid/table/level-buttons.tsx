import styles from './level-buttons.module.scss';

import { Tooltip } from '#components/tooltip';

import { BarButton } from './bar-button';
import { type LevelAction, levelIcons } from './level-action';

export interface LevelButton {
	action: LevelAction;
	label: string;
	/** Нет, если кнопке нечего делать. */
	onClick: (() => void) | undefined;
}

interface LevelButtonsProps {
	buttons: readonly LevelButton[];
}

/** Кнопки уровней в полосе над таблицей, прижаты к правому краю. */
export function LevelButtons({ buttons }: LevelButtonsProps) {
	return (
		<div className={styles.root}>
			{buttons.map(({ action, label, onClick }) => (
				<Tooltip key={action} content={label}>
					<BarButton
						aria-label={label}
						data-level-action={action}
						icon={levelIcons[action]}
						isDisabled={!onClick}
						onClick={onClick}
					/>
				</Tooltip>
			))}
		</div>
	);
}
