import styles from './rows.module.scss';

import { type RefObject, useLayoutEffect } from 'react';

import { viewWidthVar } from '../table/layout';

interface RowGhostProps {
	ref: RefObject<HTMLDivElement | null>;
	rowRef: RefObject<HTMLTableRowElement | null>;
}

/** Копия строки под указателем. В верхнем слое браузера, иначе её обрезала бы рамка грида. */
export function RowGhost({
	ref,
	rowRef
}: RowGhostProps) {
	useLayoutEffect(
		() => {
			const row = rowRef.current;
			const table = row?.closest('table');
			const scroller = table?.parentElement;
			const container = ref.current;

			if (!row || !table || !scroller || !container) {
				return;
			}

			const clone = table.cloneNode(false) as HTMLTableElement;
			const colgroup = table.querySelector(':scope > colgroup');
			const body = document.createElement('tbody');
			const rowClone = row.cloneNode(true) as HTMLTableRowElement;

			if (colgroup) {
				clone.append(colgroup.cloneNode(true));
			}

			body.append(rowClone);
			clone.append(body);

			for (const element of [clone, ...clone.querySelectorAll('[id]')]) {
				element.removeAttribute('id');
			}

			container.replaceChildren(clone);
			container.style.width = `${String(scroller.clientWidth)}px`;
			const viewWidth = scroller.style.getPropertyValue(viewWidthVar);

			if (viewWidth) {
				container.style.setProperty(viewWidthVar, viewWidth);
			}

			const rowRect = row.getBoundingClientRect();
			const scrollerRect = scroller.getBoundingClientRect();

			container.style.left = `${String(scrollerRect.left)}px`;
			container.style.top = `${String(rowRect.top)}px`;
			container.showPopover();
			container.scrollLeft = scroller.scrollLeft;
		},
		[ref, rowRef]
	);

	return <div ref={ref} popover='manual' aria-hidden='true' className={styles.ghost}/>;
}
