import styles from './group-bar.module.scss';

import { type RefObject, useLayoutEffect } from 'react';

import type { GroupDrag } from './use-group-drag';

interface GroupGhostProps {
	ref: RefObject<HTMLDivElement | null>;
	drag: GroupDrag;
}

/** Название колонки под курсором. В верхнем слое браузера, иначе его обрезала бы рамка грида. */
export function GroupGhost({ ref, drag }: GroupGhostProps) {
	useLayoutEffect(
		() => {
			ref.current?.showPopover();
		},
		[ref]
	);

	return (
		<div ref={ref} popover='manual' className={styles.ghost} style={{ left: drag.x, top: drag.y }}>
			{drag.title}
		</div>
	);
}
