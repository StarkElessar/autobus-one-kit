import { findBlock } from './find-block';

/** Правка затронет несколько абзацев. Склеивать их браузеру нельзя: он дописывает к тексту свои стили. */
export const crossesBlocks = (root: HTMLElement, range: AbstractRange): boolean => (
	findBlock(root, range.startContainer) !== findBlock(root, range.endContainer)
);
