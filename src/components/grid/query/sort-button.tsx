import styles from './sort-button.module.scss';

import type { ReactNode } from 'react';

import { Icon } from '#components/icon';
import { sortAscSmallIcon, sortDescSmallIcon } from '#icons';

import { SortDirection } from './query';

interface SortButtonProps {
	direction: SortDirection | undefined;
	onClick: () => void;
	children: ReactNode;
}

/** Название колонки. Нажимается вся ячейка шапки, а не только текст. */
export function SortButton({
	direction,
	onClick,
	children
}: SortButtonProps) {
	return (
		<button type='button' className={styles.button} onClick={onClick}>
			<span className={styles.title}>{children}</span>
			{direction && <Icon icon={direction === SortDirection.Asc ? sortAscSmallIcon : sortDescSmallIcon}/>}
		</button>
	);
}
