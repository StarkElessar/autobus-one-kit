import styles from './expansion-panel.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, type ReactNode, useId, useRef } from 'react';

import { Icon } from '#components/icon';
import { chevronDownIcon, chevronUpIcon } from '#icons';
import { Panel } from '#internal';
import { useControllableState } from '#internal/use-controllable-value';

export interface ExpansionPanelProps extends Omit<ComponentPropsWithRef<'div'>, 'title' | 'dangerouslySetInnerHTML'> {
	/** Текст в шапке. */
	title: ReactNode;
	/** Развёрнут ли блок. Вместе с `onOpenChange` этим управляет страница. */
	open?: boolean | undefined;
	/**
	 * Развёрнут ли блок изначально, если управляет сам компонент.
	 * @default false
	 */
	defaultOpen?: boolean | undefined;
	/** Срабатывает, когда пользователь нажал на шапку. */
	onOpenChange?: ((open: boolean) => void) | undefined;
	/** Свернуть и развернуть нельзя. */
	disabled?: boolean | undefined;
	/**
	 * Прятать содержимое, а не удалять. Для того, что дорого создавать заново. Создаётся оно при первом открытии.
	 * @default false
	 */
	keepMounted?: boolean | undefined;
	/** Стоит вплотную к рамке: отступ задаёт само содержимое. */
	children?: ReactNode;
}

/** Блок с шапкой, который сворачивается. */
export function ExpansionPanel({
	title,
	open: ownOpen,
	defaultOpen = false,
	onOpenChange,
	disabled = false,
	keepMounted = false,
	className,
	children,
	...rest
}: ExpansionPanelProps) {
	const headerRef = useRef<HTMLButtonElement>(null);
	const contentId = useId();
	const [isOpen, setIsOpen] = useControllableState({
		value: ownOpen,
		defaultValue: defaultOpen,
		onValueChange: onOpenChange
	});

	return (
		<div {...rest} className={cn(styles.root, className)}>
			<button
				ref={headerRef}
				type='button'
				disabled={disabled}
				aria-expanded={isOpen}
				aria-controls={isOpen ? contentId : undefined}
				className={styles.header}
				onClick={() => {
					setIsOpen(!isOpen);
				}}
			>
				<span className={styles.title}>{title}</span>
				<Icon icon={isOpen ? chevronUpIcon : chevronDownIcon} className={styles.arrow}/>
			</button>
			<Panel
				id={contentId}
				isActive={isOpen}
				keepMounted={keepMounted}
				onFocusLost={() => {
					headerRef.current?.focus({ preventScroll: true });
				}}
			>
				{children}
			</Panel>
		</div>
	);
}
