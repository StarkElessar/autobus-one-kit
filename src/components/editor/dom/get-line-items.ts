import type { EditorLine } from './dom-types';
import { findAncestor } from './find-ancestor';

/** Пункты списков, в которых стоят эти строки, без повторов. */
export const getLineItems = (root: HTMLElement, lines: readonly EditorLine[]): HTMLElement[] => (
	[...new Set(lines.flatMap(({ container }) => findAncestor(root, container, 'LI') ?? []))]
);
