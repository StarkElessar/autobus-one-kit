import '#styles/tokens.css';

import { beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { htmlToMarkdown, Markdown, markdownToHtml } from './index';

const text = () => page.getByTestId('text').element() as HTMLElement;

const open = async (value: string | null | undefined, width = 300) => {
	await render(
		<div style={{ inlineSize: width }}>
			<Markdown data-testid='text' className='own' value={value}/>
		</div>
	);
};

beforeEach(async () => {
	applyTheme('classic');
	await page.viewport(1000, 800);
});

test('MD-1: текст показывается оформленным, атрибуты уходят на корень', async () => {
	await open('# а\n\n- [x] б\n- [ ] в\n\n> г\n\n```\nд\n```\n\n| е |\n| --- |\n| ж |');
	const checkboxes = [...text().querySelectorAll<HTMLInputElement>('li > input[type="checkbox"]')];

	expect(text().classList.contains('own')).toBe(true);
	expect(text().querySelector('h1')?.textContent).toBe('а');
	expect(checkboxes.map(({ checked, disabled }) => [checked, disabled])).toEqual([[true, true], [false, true]]);
	expect(text().querySelector('blockquote > p')?.textContent).toBe('г');
	expect(text().querySelector('pre > code')?.textContent).toBe('д\n');
	expect(text().querySelector('td')?.textContent).toBe('ж');
});

test.each([null, undefined, ''])('MD-1: %s показывается пустым', async (value) => {
	await open(value);
	expect(text().childNodes).toHaveLength(0);
});

test('MD-1: длинный код и широкая таблица прокручиваются внутри себя', async () => {
	const cells = Array.from({ length: 12 }, () => 'Длинноеслово').join(' | ');
	const rule = Array.from({ length: 12 }, () => '---').join(' | ');
	await open(`\`\`\`\n${'длинная строка '.repeat(20)}\n\`\`\`\n\n| ${cells} |\n| ${rule} |\n| ${cells} |`);

	for (const selector of ['pre', 'table']) {
		const block = text().querySelector(selector);

		expect(block?.scrollWidth).toBeGreaterThan(400);
		expect(block?.getBoundingClientRect().width).toBeLessThanOrEqual(300);
	}

	expect(text().scrollWidth).toBeLessThanOrEqual(300);
});

const dangerous = [
	'<script>x()</script>а',
	'<img src="/1.png" onerror="x()">',
	'<style>* { display: none }</style>а',
	'[а](javascript:x())',
	'<a href="javascript:x()">а</a>',
	'<iframe src="https://site.ru/"></iframe>а',
	'<svg onload="x()"></svg>а'
];

test.each(dangerous)('MD-2: вырезается опасное: %s', async (value) => {
	const pattern = /script|onerror|onload|style|iframe|site\.ru/;
	await open(value);
	expect(text().innerHTML).not.toMatch(pattern);
	expect(markdownToHtml(value)).not.toMatch(pattern);
});

test('MD-2: текст не закрывает собой страницу', async () => {
	await open('<a href="https://site.ru" style="position: fixed; inset: 0; z-index: 9">а</a>\n\nб');
	const cover = document.elementFromPoint(900, 700);

	expect(cover?.closest('a')).toBeNull();
});

test('MD-3: ссылки открываются в новой вкладке, и написанные тегом тоже', async () => {
	await open('[а](https://site.ru/а) <a href="/б">б</a> https://site.ru');
	const targets = [...text().querySelectorAll('a')].map(({ target }) => target);

	expect(targets).toEqual(['_blank', '_blank', '_blank']);
});

test('MD-3: ссылка внутри SVG не мешает показать текст', async () => {
	await open('<svg><a href="/а"><text>б</text></a></svg>\n\nв');
	expect(text().querySelector('a')?.getAttribute('target')).toBe('_blank');
	expect(text().textContent).toContain('в');
});

describe('MD-4', () => {
	test('MD-4: markdownToHtml отдаёт HTML без лишних переносов', () => {
		expect(markdownToHtml('# а\n\n- б\n\n- в\n\n**г**\n*д*')).toBe(
			'<h1>а</h1><ul><li><p>б</p></li><li><p>в</p></li></ul><p><strong>г</strong>\n<em>д</em></p>'
		);
	});

	test('MD-4: htmlToMarkdown переводит обратно', () => {
		expect(htmlToMarkdown('<h1>а</h1><p><b>б</b></p>')).toBe('# а\n\n**б**');
	});
});
