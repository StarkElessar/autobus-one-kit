import styles from './scheduler.module.scss';

import type { ReactNode } from 'react';

interface DayLinkProps {
	children: ReactNode;
	/** Без него это текст: вида «День» нет. */
	onOpen: (() => void) | undefined;
}

/** День в шапке недели или число в месяце: открывает этот день. */
export function DayLink({ children, onOpen }: DayLinkProps) {
	return onOpen
		? <button type='button' className={styles.dayLink} onClick={onOpen}>{children}</button>
		: <span className={styles.dayText}>{children}</span>;
}
