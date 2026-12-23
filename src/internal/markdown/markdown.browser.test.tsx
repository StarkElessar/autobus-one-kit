import { describe, expect, test, vi } from 'vitest';

import { htmlToMarkdown } from './html-to-markdown';
import { markdownToHtml } from './markdown-to-html';
import { normalizeTree } from './normalize-tree';
import { parseMarkdown } from './parse-markdown';
import { readTree } from './read-tree';

const blank = 'target="_blank"';

describe('Markdown и HTML туда и обратно', () => {
	test.each<[string, string]>([
		['<p>Встретить группу</p>', 'Встретить группу'],
		['<p>а</p><p>б</p>', 'а\n\nб'],
		['<p>а<br>б</p>', 'а\\\nб'],
		['<h1>а</h1><h2>б</h2><h6>в</h6>', '# а\n\n## б\n\n###### в'],
		['<h2>а<br>б</h2>', '## а<br>б'],
		['<p><strong>а</strong> <em>б</em> <s>в</s></p>', '**а** *б* ~~в~~'],
		['<p><strong><em>а</em></strong></p>', '**_а_**'],
		['<p><em><strong>а</strong></em></p>', '***а***'],
		['<p>а<strong>б</strong>в</p>', 'а**б**в'],
		['<p><strong>«а»</strong>б</p>', '<strong>«а»</strong>б'],
		['<ul><li>а</li><li>б</li></ul>', '- а\n- б'],
		['<ol><li>а</li><li>б</li></ol>', '1. а\n2. б'],
		['<ol start="3"><li>а</li></ol>', '3. а'],
		['<ul><li>а<ol><li>б</li></ol></li><li>в</li></ul>', '- а\n  1. б\n- в'],
		['<ol><li>а<ul><li>б</li></ul></li></ol>', '1. а\n   - б'],
		['<ul><li><p>а</p></li><li><p>б</p></li></ul>', '- а\n\n- б'],
		['<ul><li>а<br>б</li></ul>', '- а\\\n  б'],
		['<ul><li>а</li></ul><ul><li>б</li></ul>', '- а\n\n* б'],
		['<ol><li>а</li></ol><ol><li>б</li></ol>', '1. а\n\n1) б'],
		['<ul><li></li><li>а</li></ul>', '-\n- а'],
		['<ol><li>а</li></ol><ol><li>б</li></ol><ol><li>в</li></ol>', '1. а\n\n1) б\n\n1. в'],
		['<!--а--><p>б</p>', '<!--а-->\n\nб'],
		['<p>а<br></p>', 'а<br>'],
		['<p>а</p><p><br></p><p>б</p>', 'а\n\n<br>\n\nб'],
		['<p><img src="/a.png" width="100"></p>', '<img src="/a.png" width="100">'],
		['<blockquote><p><img src="/a.png" width="100"></p></blockquote>', '> <img src="/a.png" width="100">'],
		[
			'<ul><li><p><input checked="" disabled="" type="checkbox"> а</p></li>'
			+ '<li><p><input disabled="" type="checkbox"> б</p></li></ul>',
			'- [x] а\n\n- [ ] б'
		],
		['<ul><li><input checked="" disabled="" type="checkbox"> а</li></ul>', '- [x] а'],
		['<blockquote><p>а</p><p>б</p></blockquote>', '> а\n>\n> б'],
		['<blockquote><p>а</p></blockquote><blockquote><p>б</p></blockquote>', '> а\n\n> б'],
		['<blockquote><ul><li>а</li></ul></blockquote>', '> - а'],
		['<hr>', '---'],
		['<p><code>a &lt; b</code></p>', '`a < b`'],
		['<p><code>a`b</code></p>', '``a`b``'],
		['<pre><code>а\n\n  б\n</code></pre>', '```\nа\n\n  б\n```'],
		['<pre><code class="language-ts">let a;\n</code></pre>', '```ts\nlet a;\n```'],
		[`<p><a href="https://site.ru/a" ${blank}>а</a></p>`, '[а](https://site.ru/a)'],
		[`<p><a href="https://site.ru/a b(c)" title="п &quot;к&quot;" ${blank}>а</a></p>`, '[а](<https://site.ru/a b(c)> "п \\"к\\"")'],
		[`<p><a href="https://site.ru/" ${blank}>https://site.ru/</a></p>`, '<https://site.ru/>'],
		['<p><img src="/a.png" alt="а" title="б"></p>', '![а](/a.png "б")'],
		['<p><img src="/схема 1.png" alt="*а* &amp; &quot;б&quot;"></p>', '![\\*а\\* & "б"](</схема 1.png>)'],
		[
			'<table><thead><tr><th>а</th><th style="text-align: center">б</th></tr></thead>'
			+ '<tbody><tr><td>1 | 2</td><td style="text-align: center"><strong>3</strong><br>4</td></tr></tbody></table>',
			'| а | б |\n| --- | :---: |\n| 1 \\| 2 | **3**<br>4 |'
		]
	])('RT-37: %s', (html, markdown) => {
		expect(htmlToMarkdown(html)).toBe(markdown);
		expect(markdownToHtml(markdown)).toBe(html);
	});
});

/** Одинаковое на вид записано одинаково. */
const normalize = (html: string): string => normalizeTree(readTree(html)).innerHTML;

describe('Чего нет в Markdown', () => {
	test.each<[string, string]>([
		['<p style="text-align: center">а</p>', '<p style="text-align: center">а</p>'],
		['<p><span style="color: red">а</span> <u>б</u> H<sub>2</sub>O</p>', '<span style="color: red">а</span> <u>б</u> H<sub>2</sub>O'],
		['<p><a href="https://site.ru">а</a></p>', '<a href="https://site.ru">а</a>'],
		['<p><img src="/a.png" width="100"></p>', '<img src="/a.png" width="100">'],
		['<ul style="margin-left: 30px"><li>а</li></ul>', '<ul style="margin-left: 30px"><li>а</li></ul>'],
		['<ul><li style="color: red">а</li></ul>', '<ul><li style="color: red">а</li></ul>'],
		['<ul><li>а</li><ul><li>б</li></ul></ul>', '<ul><li>а</li><ul><li>б</li></ul></ul>'],
		['<ol type="a"><li>а</li></ol>', '<ol type="a"><li>а</li></ol>'],
		['<div>а</div>', '<div>а</div>'],
		['<noindex><p>а</p></noindex>', '<noindex>\n<p>а</p></noindex>'],
		['<pre>а\n\nб</pre>', '<pre>а&#10;\nб</pre>'],
		['<pre> </pre>', '<pre> </pre>'],
		['<noindex title="а&gt;б"><p>в</p></noindex>', '<noindex title="а&gt;б">\n<p>в</p></noindex>'],
		['<p title="а\n\nб">в</p>', '<p title="а&#10;\nб">в</p>'],
		[
			'<p><span style="white-space: pre-wrap">а   б</span></p>',
			'<span style="white-space: pre-wrap">а   б</span>'
		],
		[
			'<table style="width: 100%"><tbody><tr><td>а</td></tr></tbody></table>',
			'<table style="width: 100%">\n<tbody>\n<tr><td>а</td></tr>\n</tbody>\n</table>'
		]
	])('RT-37: %s остаётся тегами', (html, markdown) => {
		expect(htmlToMarkdown(html)).toBe(markdown);
		expect(normalize(markdownToHtml(markdown))).toBe(html);
	});
});

describe('Знаки в обычном тексте', () => {
	test.each<[string, string]>([
		['1. а', '1\\. а'],
		['- а', '\\- а'],
		['+ а', '\\+ а'],
		['# а', '\\# а'],
		['&gt; а', '\\> а'],
		['===', '\\==='],
		['2026.12', '2026.12'],
		['+79123456789', '+79123456789'],
		['5 * 3, file_name, _а_', '5 \\* 3, file_name, \\_а\\_'],
		['`а` [б](в) ~г~ \\', '\\`а\\` \\[б\\](в) \\~г\\~ \\\\'],
		['&lt;b&gt; а < б', '\\<b> а < б'],
		['&amp;amp; а &amp; б', '\\&amp; а & б'],
		['а&nbsp;', 'а&nbsp;'],
		['https://site.ru www.site.ru a@site.ru', 'https\\://site.ru www\\.site.ru a\\@site.ru'],
		['!<a href="/а" target="_blank">б</a>', '\\![б](/а)']
	])('RT-37: %s', (text, markdown) => {
		expect(htmlToMarkdown(`<p>${text}</p>`)).toBe(markdown);
		expect(normalize(markdownToHtml(markdown))).toBe(normalize(`<p>${text}</p>`));
	});
});

test('RT-37: запись одна: голый текст это абзац, пробел на краю слова стоит рядом с ним, невидимых пробелов нет', () => {
	expect(htmlToMarkdown('а<p>\n  <b>б </b>в <i> г</i> </p>д<br>е')).toBe('а\n\n**б** в *г*\n\nд\\\nе');
	expect(htmlToMarkdown('<p><b>а\n</b>б</p>')).toBe('**а** б');
	expect(htmlToMarkdown('<pre><code>а<br>б</code></pre>')).toBe('```\nа\nб\n```');
});

test('RT-37: порядок атрибутов у ссылки и картинки не важен, пустые стиль и класс ничего не значат', () => {
	expect(htmlToMarkdown('<p><a target="_blank" title="б" href="/а">а</a></p>')).toBe('[а](/а "б")');
	expect(htmlToMarkdown('<p><img alt="в" src="/а.png"></p>')).toBe('![в](/а.png)');
	expect(htmlToMarkdown('<p style=""><b class="">а</b></p>')).toBe('**а**');
	expect(htmlToMarkdown('<p><b @х="1">а</b></p>')).toBe('<p><strong @х="1">а</strong></p>');
});

test('RT-37: любые соседи не сливаются и не теряются', () => {
	const blocks = [
		'<p>а</p>',
		'<h2>а</h2>',
		'<ul><li>а</li></ul>',
		'<ol><li>а</li></ol>',
		'<ul><li><p>а</p></li><li><p>б</p></li></ul>',
		'<blockquote><p>а</p></blockquote>',
		'<hr>',
		'<pre>а</pre>',
		'<pre><code>а\n\nб\n</code></pre>',
		'<table><thead><tr><th>а</th></tr></thead></table>',
		'<table><tbody><tr><td>а</td></tr></tbody></table>',
		'<div>а</div>',
		'<!--а-->',
		'<p style="color: red">а</p>',
		'<video src="/а"></video>',
		'<p><br></p>',
		'<p><img src="/a.png" width="100"></p>'
	];
	const wrappers = [
		(html: string) => html,
		(html: string) => `<blockquote>${html}</blockquote>`,
		(html: string) => `<ul><li>${html}</li><li>в</li></ul>`
	];
	const lost = blocks.flatMap((first) => blocks.flatMap((second) => wrappers.map((wrap) => normalize(wrap(first + second)))))
		.filter((html) => normalize(markdownToHtml(htmlToMarkdown(html))) !== html);

	expect(lost).toEqual([]);
});

test.each([
	['списки', '<ul><li>а', '</li></ul>'],
	['цитаты', '<blockquote>', '</blockquote>'],
	['цитаты из почты', '<blockquote style="margin: 0">', '</blockquote>'],
	['списки, которых в Markdown не бывает', '<ul><li>а<p>б</p>', '</li></ul>']
])('RT-37: глубоко вложенные %s переводятся сразу', (_, before, after) => {
	const html = `${before.repeat(25)}<p style="color: red">б</p>${after.repeat(25)}`;
	const start = performance.now();

	expect(normalize(markdownToHtml(htmlToMarkdown(html)))).toBe(normalize(html));
	expect(performance.now() - start).toBeLessThan(1000);
}, 5000);

test.each([
	['цитат', markdownToHtml(`${'>'.repeat(600)} а`)],
	['списков', `${'<ul><li>а'.repeat(250)}${'</li></ul>'.repeat(250)}`]
])('RT-37: сотни вложенных %s переводятся быстро и не теряются', (_, html) => {
	const start = performance.now();

	expect(normalize(markdownToHtml(htmlToMarkdown(html)))).toBe(html);
	expect(performance.now() - start).toBeLessThan(1000);
}, 20000);

test('RT-37: HTML без лишнего: соседние теги это разные абзацы, служебного и пустого в нём нет', () => {
	expect(markdownToHtml('<br>\n\n<img src="/1.png">\nа\n\n- <br>\n- б')).toBe(
		'<p><br></p><p><img src="/1.png">\nа</p><ul><li><br></li><li>б</li></ul>'
	);
	expect(markdownToHtml('<style>p {}</style>\n\nа')).toBe('<p>а</p>');
	expect(markdownToHtml('<b>\n\nа\n\n</b>')).toBe('<b><p>а</p></b>');
	expect(markdownToHtml('<br>\n')).toBe('<p><br></p>');
	expect(markdownToHtml('а <textarea><b></textarea>')).toBe('<p>а <textarea>&lt;b&gt;</textarea></p>');
	expect(markdownToHtml('![**а** б](/а.png)')).toBe('<p><img src="/а.png" alt="а б"></p>');
	expect(parseMarkdown('<iframe src="/а">\n\n</iframe>')).not.toContain('gap');
	expect(markdownToHtml('<blockquote>\n<!--а-->\n<p>б</p>\n</blockquote>')).toBe('<blockquote>\n<!--а--><p>б</p></blockquote>');
});

test('RT-37: опасное внутри ссылки не выполняется и до очистки', async () => {
	const trap = vi.fn<() => void>();
	document.addEventListener('markdown-trap', trap);
	markdownToHtml('[<img src="data:," onerror="document.dispatchEvent(new Event(\'markdown-trap\'))">](https://site.ru)');
	await new Promise((resolve) => {
		setTimeout(resolve, 200);
	});
	document.removeEventListener('markdown-trap', trap);
	expect(trap).not.toHaveBeenCalled();
});

test.each([
	['[а](https://site.ru/?x=1&amp;y=2 "п &quot;к&quot;")', 'https://site.ru/?x=1&y=2', 'п "к"'],
	['[а](https://site.ru/?x=1&copy)', 'https://site.ru/?x=1&copy', '']
])('RT-37: адрес и подсказка ссылки: %s', (markdown, href, title) => {
	const link = readTree(markdownToHtml(markdown)).querySelector('a');

	expect(link?.getAttribute('href')).toBe(href);
	expect(link?.title).toBe(title);
});

test('RT-37: слишком глубокий текст остаётся простым текстом', () => {
	const text = `${'>'.repeat(20000)} <b>а</b> &lt;`;

	expect(readTree(markdownToHtml(text)).querySelector('p')?.textContent).toBe(text);
});
