import { isBlock } from './is-block';

/** Внутри есть другие блоки: абзацы, списки, таблицы. */
export const hasBlocks = (block: HTMLElement): boolean => [...block.children].some((child) => isBlock(child));
