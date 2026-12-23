import styles from './schedule-frame.module.scss';

import cn from 'classnames';
import type { ComponentPropsWithRef, ReactNode } from 'react';

import { useTranslate } from '../kit-context';

interface ScheduleFrameProps extends ComponentPropsWithRef<'div'> {
	height: number | 'fill';
	loading: boolean;
	toolbar: ReactNode;
	footer?: ReactNode;
	/** Прокручиваемая область. */
	children: ReactNode;
}

/** Рамка календаря с событиями: шапка, содержимое, слой загрузки и подвал. */
export function ScheduleFrame({
	height,
	loading,
	toolbar,
	footer,
	children,
	className,
	style,
	...rest
}: ScheduleFrameProps) {
	const translate = useTranslate();

	return (
		<div
			role='group'
			{...rest}
			className={cn(styles.root, className)}
			data-height={height === 'fill' ? height : undefined}
			style={height === 'fill' ? style : { blockSize: height, ...style }}
		>
			{toolbar}
			<div className={styles.body}>
				{children}
				{loading && (
					<div className={styles.veil}>
						<span role='status' aria-label={translate('loading')} className={styles.loader}/>
					</div>
				)}
			</div>
			{footer}
		</div>
	);
}
