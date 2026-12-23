import styles from './markdown.module.scss';
import richTextStyles from '#internal/rich-text.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, useMemo } from 'react';

import { markdownToHtml } from '#internal/markdown/markdown-to-html';
import { readTree } from '#internal/markdown/read-tree';

export interface MarkdownProps extends Omit<ComponentPropsWithRef<'div'>, 'children' | 'dangerouslySetInnerHTML'> {
	/** Текст в Markdown. Опасное вырезается. */
	value: string | null | undefined;
}

/** Ссылка, написанная тегом, тоже открывается в новой вкладке. */
const renderMarkdown = (value: string): string => {
	const root = readTree(markdownToHtml(value));

	for (const link of root.querySelectorAll('a')) {
		// у ссылки внутри SVG свойство `target` только для чтения
		link.setAttribute('target', '_blank');
	}

	return root.innerHTML;
};

/** Показывает Markdown оформленным текстом. */
export function Markdown({ value, className, ...rest }: MarkdownProps) {
	const html = useMemo(() => ({ __html: renderMarkdown(value ?? '') }), [value]);

	return <div {...rest} className={cn(styles.root, richTextStyles.text, className)} dangerouslySetInnerHTML={html}/>;
}
