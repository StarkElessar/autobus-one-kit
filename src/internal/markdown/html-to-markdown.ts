import { normalizeTree } from './normalize-tree';
import { readTree } from './read-tree';
import { writeBlocks } from './write-block';

/**
 * Markdown из HTML. Чего в Markdown нет, остаётся тегами: каждый блок сразу читается обратно,
 * и если вышло не то же самое, он целиком записывается тегами.
 */
export const htmlToMarkdown = (html: string): string => writeBlocks(normalizeTree(readTree(html)).childNodes);
