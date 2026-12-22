import styles from './top-bar.module.scss';

import type { ComponentPropsWithRef } from 'react';

type TopBarProps = Omit<ComponentPropsWithRef<'div'>, 'role' | 'className'>;

/** Полоса над таблицей: группировка, число отмеченных строк, кнопки уровней дерева. */
export function TopBar(props: TopBarProps) {
	return <div {...props} role='group' className={styles.bar}/>;
}
