import { afterEach, describe, expect, test, vi } from 'vitest';

import { canOutdent } from './can-outdent';
import { deleteSelection } from './delete-selection';
import { deleteTable } from './delete-table';
import { deleteTableColumn } from './delete-table-column';
import { deleteTableRow } from './delete-table-row';
import { closeAll, type Command, open, run, same } from './dom-test-utils';
import type { EditorAlign, EditorBlockFormat, EditorFormat, EditorTextStyle } from './dom-types';
import { getLinks } from './get-links';
import { hasAlign } from './has-align';
import { indent } from './indent';
import { insertTable } from './insert-table';
import { insertTableColumn } from './insert-table-column';
import { insertTableRow } from './insert-table-row';
import { outdent } from './outdent';
import { readBlockFormat } from './read-block-format';
import { readTextStyle } from './read-text-style';
import { removeLinks } from './remove-links';
import { setBlockFormat } from './set-block-format';
import { setTextStyle } from './set-text-style';
import { readTableGrid } from './table-grid';
import { toggleAlign } from './toggle-align';
import { toggleFormat } from './toggle-format';

afterEach(closeAll);

const format = (name: EditorFormat): Command => (root, range) => {
	toggleFormat(root, range, name);
};
const align = (side: EditorAlign): Command => (root, range) => {
	toggleAlign(root, range, side);
};
const block = (name: EditorBlockFormat): Command => (root, range) => {
	setBlockFormat(root, range, name);
};
const row = (side: 'above' | 'below'): Command => (root, range) => {
	insertTableRow(root, range, side);
};
const column = (side: 'left' | 'right'): Command => (root, range) => {
	insertTableColumn(root, range, side);
};
const table = (rows: string): string => `<table><tbody>${rows}</tbody></table>`;
const empty = '<br>';

/** Какой ячейкой закрыто каждое место таблицы: видно и дыры, и лишние столбцы. */
const readMap = (root: HTMLElement): string[] => {
	const element = root.querySelector('table');

	return (element ? readTableGrid(element).cells : [])
		.map((cells) => [...cells].map((cell) => cell ? cell.textContent || '_' : '?').join(''));
};

describe('оформление букв', () => {
	test.each<[string, EditorFormat, string]>([
		['<p>а[б]в</p>', 'strikethrough', '<p>а<s>б</s>в</p>'],
		['<p>а<strike>[б]</strike>в</p>', 'strikethrough', '<p>абв</p>'],
		['<p>а<del>[б]</del>в</p>', 'strikethrough', '<p>абв</p>'],
		['<p>м[2]</p>', 'superscript', '<p>м<sup>2</sup></p>'],
		['<p>м<sup>[2]</sup></p>', 'subscript', '<p>м<sub>2</sub></p>'],
		['<p>м<sup>1[2]3</sup></p>', 'subscript', '<p>м<sup>1</sup><sub>2</sub><sup>3</sup></p>'],
		['<p>м<span style="vertical-align:super">[2]</span></p>', 'superscript', '<p>м2</p>'],
		// подчёркивание и зачёркивание лежат в одном свойстве, снимается только своё
		[
			'<p><span style="text-decoration:underline line-through">[а]</span></p>',
			'strikethrough',
			'<p><span style="text-decoration:underline">а</span></p>'
		],
		[
			'<p><span style="text-decoration:underline line-through">[а]</span></p>',
			'underline',
			'<p><span style="text-decoration:line-through">а</span></p>'
		],
		['<p><s>а</s>[б]</p>', 'strikethrough', '<p><s>аб</s></p>']
	])('RT-26: %s, %s', (marked, name, expected) => {
		expect(run(marked, format(name)).result).toBe(same(expected));
	});

	test.each<[string, 'font-family' | 'font-size', string | null, string]>([
		['<p>а[бв]г</p>', 'font-family', 'Georgia', '<p>а<span style="font-family:Georgia">бв</span>г</p>'],
		['<p><font face="Arial">[а]</font></p>', 'font-family', 'Georgia', '<p><span style="font-family:Georgia">а</span></p>'],
		['<p><font size="5" color="red">[а]</font></p>', 'font-size', null, '<p><font color="red">а</font></p>'],
		['<p><span style="font-size:18px;color:red">[а]</span></p>', 'font-size', null, '<p><span style="color:red">а</span></p>']
	])('RT-30: %s, %s: %s', (marked, property, value, expected) => {
		const { result } = run(marked, (root, range) => {
			setTextStyle(root, range, property, value);
		});

		expect(result).toBe(same(expected));
	});

	test.each<[string, 'font-family' | 'font-size', string | null]>([
		['<p>[]а</p>', 'font-size', null],
		['<p><span style="font-size:13px">а[]</span></p>', 'font-size', '13px'],
		['<p><span style="font-size:10pt">а[]</span></p>', 'font-size', '10pt'],
		['<p><span style="font-family:Georgia, serif">а[]</span></p>', 'font-family', 'Georgia'],
		['<p><span style="font-family:\'Courier New\'">а[]</span></p>', 'font-family', 'Courier New'],
		['<p><font face="Arial">а[]</font></p>', 'font-family', 'Arial'],
		['<p>[а<span style="font-size:13px">б]</span></p>', 'font-size', null]
	])('RT-30: под курсором %s, %s', (marked, property, expected) => {
		const { root, range } = open(marked);

		expect(readTextStyle(root, range, property)).toBe(expected);
	});

	test('RT-34: снимает все ссылки в выделенном, ссылка с картинкой тоже', () => {
		const { result } = run(
			'<p>[<a href="#1">а</a> б <a href="#2"><img src="data:,"></a>] <a href="#3">в</a></p>',
			removeLinks
		);

		expect(result).toBe('<p>а б <img src="data:,"> <a href="#3">в</a></p>');
	});

	test.each([
		['<p>[<a name="x">а</a> <a href="#x">б</a>]</p>', '<p><a name="x">а</a> б</p>'],
		['<p><a name="x">а[]б</a></p>', '<p><a name="x">аб</a></p>'],
		['<p><a href="#1">а[</a>б]</p>', '<p><a href="#1">а</a>б</p>']
	])('RT-34: якорь и ссылка рядом с выделением остаются, %s', (marked, expected) => {
		expect(run(marked, removeLinks).result).toBe(expected);
	});

	test('RT-34: ссылка вне редактора не считается', () => {
		const { root } = open('<p>а</p>');
		const { range } = open('<p><a href="#">б[]</a></p>');

		expect(getLinks(root, range)).toEqual([]);
	});

	test('RT-34: ссылки ищутся за один проход по тексту', () => {
		const { root, range } = open(`<p>[а</p>${'<p>б <a href="#">в</a> г</p>'.repeat(200)}<p>д]</p>`);
		const contains = vi.spyOn(Node.prototype, 'contains');
		const links = getLinks(root, range);
		const { length: calls } = contains.mock.calls;
		contains.mockRestore();

		expect(links).toHaveLength(200);
		expect(calls).toBeLessThan(2000);
	});
});

describe('оформление целого абзаца', () => {
	const style = (property: EditorTextStyle, value: string | null = null): Command => (root, range) => {
		setTextStyle(root, range, property, value);
	};

	test.each<[string, Command, string]>([
		['<p style="font-size:18px">[абв]</p>', style('font-size'), '<p>абв</p>'],
		['<p style="font-size:18px">а[б]в</p>', style('font-size'),
			'<p><span style="font-size:18px">а</span>б<span style="font-size:18px">в</span></p>'],
		['<div style="font-family:Arial"><p>[а]</p><p style="font-family:Georgia">б</p><p>в</p></div>', style('font-family'),
			'<div><p>а</p><p style="font-family:Georgia">б</p><p style="font-family:Arial">в</p></div>'],
		['<div style="font-size:18px">\n<p>[а]</p>\n<p>б</p>\n</div>', style('font-size'),
			'<div>\n<p>а</p>\n<p style="font-size:18px">б</p>\n</div>'],
		['<p style="font-size:18px">[а]<b>б</b><img src="data:,"></p>', style('font-size'),
			'<p>а<b style="font-size:18px">б</b><img src="data:,"></p>'],
		['<p style="font-size:18px">[аб]</p>', style('font-size', '20px'),
			'<p style="font-size:18px"><span style="font-size:20px">аб</span></p>']
	])('RT-30: %s', (marked, command, expected) => {
		expect(run(marked, command).result).toBe(same(expected));
	});

	test.each<[string, EditorFormat, string]>([
		['<p style="text-decoration:line-through">[абв]</p>', 'strikethrough', '<p>абв</p>'],
		['<p style="text-decoration:underline">а[б]</p>', 'underline', '<p><span style="text-decoration:underline">а</span>б</p>'],
		['<p style="text-decoration:underline line-through">[аб]</p>', 'underline', '<p style="text-decoration:line-through">аб</p>'],
		['<p style="text-decoration:underline"><span style="text-decoration:none">а</span>[б]</p>', 'underline',
			'<p><span style="text-decoration:underline">а</span>б</p>'],
		['<p><b class="k">[аб]</b></p>', 'bold', '<p><span class="k">аб</span></p>'],
		['<p><b class="k" data-x="1" style="color:red">[аб]</b></p>', 'bold',
			'<p><span class="k" data-x="1" style="color:red">аб</span></p>']
	])('RT-26: %s, %s', (marked, name, expected) => {
		const { result } = run(marked, format(name));
		// запись через text-decoration-line значит то же самое
		expect(result.replace(/text-decoration-line/g, 'text-decoration')).toBe(same(expected));
	});

	test.each<EditorFormat>(['strikethrough', 'subscript', 'superscript'])('RT-26: %s без набранного текста не оставляет тегов', (name) => {
		expect(run('<p>аб[]</p>', format(name)).result).toBe('<p>аб</p>');
	});
});

describe('выравнивание', () => {
	const center = 'style="text-align:center"';

	test.each([
		['<p>а[]б</p>', `<p ${center}>аб</p>`],
		[`<p ${center}>а[]б</p>`, '<p>аб</p>'],
		['<p align="center">а[]б</p>', '<p>аб</p>'],
		['<p align="right">а[]б</p>', `<p ${center}>аб</p>`],
		[`<p ${center}>[а</p><p>б]</p>`, `<p ${center}>а</p><p ${center}>б</p>`],
		['а[]б<br>вг', `<p ${center}>аб<br>вг</p>`],
		['[аб<br>вг]', `<p ${center}>аб<br>вг</p>`],
		['а[]<ul><li>б</li></ul>в', `<p ${center}>а</p><ul><li>б</li></ul>в`],
		['<div>а[]<p>б</p></div>', `<div><p ${center}>а</p><p>б</p></div>`],
		['<ul><li>а[]</li><li>б</li></ul>', `<ul><li ${center}>а</li><li>б</li></ul>`],
		['<ul><li><p>а[]</p></li></ul>', `<ul><li><p ${center}>а</p></li></ul>`],
		[table('<tr><td>а[]</td><td>б</td></tr>'), table(`<tr><td ${center}>а</td><td>б</td></tr>`)],
		// выравнивание снаружи отменяется внутри
		[
			table(`<tr><td ${center}><p>а[]</p></td></tr>`),
			table(`<tr><td ${center}><p style="text-align:left">а</p></td></tr>`)
		],
		['<p>[<img src="data:,">]</p>', '<p><img src="data:," style="display:block;margin-left:auto;margin-right:auto"></p>'],
		[
			'<p>[<img src="data:," style="float:left;width:50%">]</p>',
			'<p><img src="data:," style="display:block;margin-left:auto;margin-right:auto;width:50%"></p>'
		],
		['<p>[<img src="data:," style="display:block;margin-left:auto;margin-right:auto">]</p>', '<p><img src="data:,"></p>']
	])('RT-27: по центру %s', (marked, expected) => {
		expect(run(marked, align('center')).result).toBe(same(expected));
	});

	test('RT-27: картинка справа обтекается текстом, повторно снимается', () => {
		const { root, range, result } = run('<p>[<img src="data:," align="left">]<b>а</b></p>', align('right'));
		expect(result).toBe(same('<p><img src="data:," style="float:right"><b>а</b></p>'));

		align('right')(root, range);
		expect(root.innerHTML).toBe('<p><img src="data:,"><b>а</b></p>');
	});

	test('RT-27: пустое поле получает абзац, курсор стоит в нём', () => {
		const { root, range } = run('[]', align('center'));

		expect(root.firstElementChild?.matches('p[style*="center"]')).toBe(true);
		expect(root.firstElementChild?.contains(range.startContainer)).toBe(true);
	});

	test('RT-27: проверка того, что нажато, текст не меняет', () => {
		const { root, range } = open('а<b>б[]<br>в</b>');
		const before = root.innerHTML;

		expect(hasAlign(root, range, 'center')).toBe(false);
		expect(root.innerHTML).toBe(before);
	});
});

describe('отступы', () => {
	const shift = 'style="margin-left:30px"';

	test.each([
		['<p>а[]</p>', `<p ${shift}>а</p>`],
		[`<p ${shift}>а[]</p>`, '<p style="margin-left:60px">а</p>'],
		['<ul><li>а</li><li>б[]</li></ul>', '<ul><li>а<ul><li>б</li></ul></li></ul>'],
		['<ol><li>а</li><li>б[]</li></ol>', '<ol><li>а<ol><li>б</li></ol></li></ol>'],
		['<ul><li>а[]</li><li>б</li></ul>', `<ul ${shift}><li>а</li><li>б</li></ul>`],
		['<ul><li>[а</li><li>б]</li></ul>', `<ul ${shift}><li>а</li><li>б</li></ul>`],
		['<ul><li>а<ul><li>б</li></ul></li><li>в[]</li></ul>', '<ul><li>а<ul><li>б</li><li>в</li></ul></li></ul>'],
		['<ul><li>а</li><li>[б</li><li>в]</li></ul>', '<ul><li>а<ul><li>б</li><li>в</li></ul></li></ul>'],
		['<ul><li>а</li><li>[б<ul><li>в]</li></ul></li></ul>', '<ul><li>а<ul><li>б<ul><li>в</li></ul></li></ul></li></ul>'],
		['<ul><li>а</li><ul><li>б</li></ul><li>в[]</li></ul>', '<ul><li>а</li><ul><li>б</li><li>в</li></ul></ul>'],
		[table('<tr><td>а[]</td></tr>'), table('<tr><td style="padding-left:30px">а</td></tr>')],
		[
			`<ul><li>а</li><li>${table('<tr><td>б[]</td></tr>')}</li></ul>`,
			`<ul><li>а</li><li>${table('<tr><td style="padding-left:30px">б</td></tr>')}</li></ul>`
		]
	])('RT-28: увеличить %s', (marked, expected) => {
		expect(run(marked, indent).result).toBe(same(expected));
	});

	test.each([
		[`<p ${shift}>а[]</p>`, '<p>а</p>'],
		['<p style="margin-left:10px;color:red">а[]</p>', '<p style="color:red">а</p>'],
		['<ul><li>а<ul><li>б[]</li></ul></li></ul>', '<ul><li>а</li><li>б</li></ul>'],
		['<ul><li>а<ul><li>б[]</li><li>в</li></ul></li></ul>', '<ul><li>а</li><li>б<ul><li>в</li></ul></li></ul>'],
		['<ul><li>а<ul><li>[б</li><li>в]</li></ul></li></ul>', '<ul><li>а</li><li>б</li><li>в</li></ul>'],
		['<ul><li>а<ul><li>б</li><li>в[]</li></ul></li><li>г</li></ul>', '<ul><li>а<ul><li>б</li></ul></li><li>в</li><li>г</li></ul>'],
		['<ul><li>а</li><ul><li>б[]</li></ul></ul>', '<ul><li>а</li><li>б</li></ul>'],
		['<ul><li><ul><li>а[]</li></ul></li></ul>', '<ul><li>а</li></ul>'],
		[`<ul ${shift}><li>а</li><li>б[]</li></ul>`, '<ul><li>а</li><li>б</li></ul>'],
		[`<ul><li>а<ul ${shift}><li>б[]</li></ul></li></ul>`, '<ul><li>а<ul><li>б</li></ul></li></ul>'],
		['<p>а[]</p>', '<p>а</p>'],
		['<ul><li>а[]</li></ul>', '<ul><li>а</li></ul>'],
		['<ul><li>а<ul><li>б[]</li></ul>хвост</li></ul>', '<ul><li>а</li><li>б<br>хвост</li></ul>'],
		['<ul><li>а<ul><li>б[]</li><li>в</li></ul>хвост</li></ul>', '<ul><li>а</li><li>б<ul><li>в</li></ul>хвост</li></ul>'],
		['<ul><li>а<ul><li>б[]</li></ul><p>хвост</p></li></ul>', '<ul><li>а</li><li>б<p>хвост</p></li></ul>'],
		['<ul><li>а<ul><li>[б</li><li>в]</li></ul>хвост</li></ul>', '<ul><li>а</li><li>б</li><li>в<br>хвост</li></ul>']
	])('RT-28: уменьшить %s', (marked, expected) => {
		expect(run(marked, outdent).result).toBe(same(expected));
	});

	test.each([
		['<p>а[]</p>', false],
		[`<p ${shift}>а[]</p>`, true],
		['<ul><li>а[]</li></ul>', false],
		[`<ul ${shift}><li>а[]</li></ul>`, true],
		['<ul><li>а<ul><li>б[]</li></ul></li></ul>', true],
		[`<ul><li>${table('<tr><td>б[]</td></tr>')}</li></ul>`, false]
	])('RT-28: есть что уменьшать, %s: %s', (marked, expected) => {
		const { root, range } = open(marked);

		expect(canOutdent(root, range)).toBe(expected);
	});
});

describe('формат абзаца', () => {
	test.each<[string, EditorBlockFormat, string]>([
		['<p>а[]б</p>', 'h2', '<h2>аб</h2>'],
		['<h2>а[]б</h2>', 'p', '<p>аб</p>'],
		['<p>а[]б</p>', 'blockquote', '<blockquote>аб</blockquote>'],
		['<blockquote>а[]б</blockquote>', 'p', '<p>аб</p>'],
		[
			'<blockquote><p>а</p><p>б[]</p><p>в</p></blockquote>',
			'p',
			'<blockquote><p>а</p></blockquote><p>б</p><blockquote><p>в</p></blockquote>'
		],
		['<blockquote><p>а[]</p></blockquote>', 'blockquote', '<blockquote><p>а</p></blockquote>'],
		['<blockquote><p>а[]</p></blockquote>', 'h1', '<blockquote><h1>а</h1></blockquote>'],
		['<p style="text-align:center">а[]<b>б</b></p>', 'h1', '<h1 style="text-align:center">а<b>б</b></h1>'],
		['<p>[а</p><h3>б]</h3>', 'h1', '<h1>а</h1><h1>б</h1>'],
		['а[]б<br>вг', 'h1', '<h1>аб<br>вг</h1>'],
		['<ul><li>а[]<ul><li>б</li></ul></li></ul>', 'h3', '<ul><li><h3>а</h3><ul><li>б</li></ul></li></ul>'],
		['<ul><li><h3>а[]</h3></li></ul>', 'p', '<ul><li><p>а</p></li></ul>'],
		['<ul><li>а[]</li></ul>', 'p', '<ul><li>а</li></ul>'],
		[table('<tr><td>а[]</td></tr>'), 'h1', table('<tr><td><h1>а</h1></td></tr>')],
		['<center>а[]</center>', 'h2', '<h2 style="text-align:center">а</h2>'],
		['<center style="text-align:right">а[]</center>', 'h2', '<h2 style="text-align:right">а</h2>'],
		['<pre>а\nб<b>в\n\nг</b>[]</pre>', 'p', '<p>а<br>б<b>в<br><br>г</b></p>']
	])('RT-29: %s, %s', (marked, name, expected) => {
		const { root, range, result } = run(marked, block(name));

		expect(result).toBe(same(expected));
		expect(root.contains(range.startContainer)).toBe(true);
	});

	test('RT-29: курсор остаётся в том же слове', () => {
		const { range } = run('<p>аб[]в</p>', block('h2'));

		expect([range.startContainer.textContent, range.startOffset]).toEqual(['абв', 2]);
	});

	test('RT-29: выделение во второй строке <pre> остаётся на тех же буквах', () => {
		const { range } = run('<pre>аб\nв[г]д\nе</pre>', block('p'));

		expect(range.toString()).toBe('г');
	});

	test('RT-29: пустое поле становится заголовком, курсор в нём', () => {
		const { root, range } = run('[]', block('h2'));

		expect(root.querySelector('h2')?.contains(range.startContainer)).toBe(true);
	});

	test.each([
		['<p>а[]</p>', 'p'],
		['<h4>а[]</h4>', 'h4'],
		['<blockquote><p>а[]</p></blockquote>', 'blockquote'],
		['<p>[а</p><h4>б]</h4>', null]
	])('RT-29: под курсором %s: %s', (marked, expected) => {
		const { root, range } = open(marked);

		expect(readBlockFormat(root, range)).toBe(expected);
	});
});

describe('новая таблица', () => {
	const insert: Command = (root, range) => {
		insertTable(root, range, 2, 1);
	};
	const added = '<table style="width:100%"><tbody><tr>'
		+ `<td style="width:50%">${empty}</td><td style="width:50%">${empty}</td></tr></tbody></table>`;

	test.each([
		['<p>а[]б</p>', `<p>а</p>${added}<p>б</p>`],
		['<p>[]а</p>', `${added}<p>а</p>`],
		['<p>а[]</p>', `<p>а</p>${added}<p>${empty}</p>`],
		['<p>а[]</p><p>б</p>', `<p>а</p>${added}<p>б</p>`],
		['[]', `${added}<p>${empty}</p>`],
		['а[]б', `<p>а</p>${added}<p>б</p>`],
		['<p>а[б]в</p>', `<p>а</p>${added}<p>в</p>`],
		['<p><b>а[]б</b></p>', `<p><b>а</b></p>${added}<p><b>б</b></p>`],
		['<ul><li>а[]<ul><li>б</li></ul></li></ul>', `<ul><li>а${added}<ul><li>б</li></ul></li></ul>`],
		['<ul><li>а[]</li></ul>', `<ul><li>а${added}</li></ul><p>${empty}</p>`],
		['<ul><li>а[]б</li></ul>', `<ul><li>а${added}б</li></ul>`],
		['<ul><li>[]а</li></ul>', `<ul><li>${added}а</li></ul>`],
		['<ul><li><b>[]а</b></li></ul>', `<ul><li>${added}<b>а</b></li></ul>`],
		['<ul><li><b>а[]б</b></li></ul>', `<ul><li><b>а</b>${added}<b>б</b></li></ul>`],
		['<ul><li>а[]<br>б</li></ul>', `<ul><li>а${added}б</li></ul>`],
		['<ul><li><p>а[]б</p></li></ul>', `<ul><li><p>а</p>${added}<p>б</p></li></ul>`],
		['<ul><li>а<ul><li>б</li></ul>в[]г</li></ul>', `<ul><li>а<ul><li>б</li></ul>в${added}г</li></ul>`]
	])('RT-31: %s', (marked, expected) => {
		const { root, range, result } = run(marked, insert);

		expect(result).toBe(same(expected));
		expect(root.querySelector('td')?.contains(range.startContainer)).toBe(true);
	});

	const old = table('<tr><td>я</td></tr>');
	const titled = (caption: string) => `<table><caption>${caption}</caption><tbody><tr><td>я</td></tr></tbody></table>`;

	test.each([
		[`${old}<p>[]<br></p>`, `${old}<p>${empty}</p>${added}<p>${empty}</p>`],
		[`${old}<p>[]а</p>`, `${old}<p>${empty}</p>${added}<p>а</p>`],
		[`<p>а[]</p>${old}`, `<p>а</p>${added}<p>${empty}</p>${old}`],
		[`${old}<p>[]<br></p>${old}`, `${old}<p>${empty}</p>${added}<p>${empty}</p>${old}`],
		[`<ul><li>а[]${old}</li></ul>`, `<ul><li>а${added}<p>${empty}</p>${old}</li></ul>`],
		[`${old}\n<p>[]<br></p>`, `${old}\n<p>${empty}</p>${added}<p>${empty}</p>`],
		[`<ul><li><b>а</b>[]${old}</li></ul>`, `<ul><li><b>а</b>${added}<p>${empty}</p>${old}</li></ul>`],
		[`<ul><li>а${old}б[]</li></ul>`, `<ul><li>а${old}б${added}</li></ul><p>${empty}</p>`],
		[titled('а[]'), `${titled('а')}<p>${empty}</p>${added}<p>${empty}</p>`],
		[`${titled('<b>а[]</b>')}<p>б</p>`, `${titled('<b>а</b>')}<p>${empty}</p>${added}<p>б</p>`]
	])('RT-31: рядом с таблицей остаётся строка для текста, %s', (marked, expected) => {
		const { root, range, result } = run(marked, insert);
		const added = [...root.querySelectorAll('table')].find(({ style }) => style.width === '100%');

		expect(result).toBe(same(expected));
		expect(added?.contains(range.startContainer)).toBe(true);
	});
});

describe('строки и столбцы', () => {
	const wide = table('<tr><td>а</td><td>б</td></tr><tr><td>в</td><td>г[]</td></tr>');

	test.each<[string, Command, string[]]>([
		[wide, row('above'), ['аб', '__', 'вг']],
		[wide, row('below'), ['аб', 'вг', '__']],
		[wide, column('left'), ['а_б', 'в_г']],
		[wide, column('right'), ['аб_', 'вг_']],
		[wide, deleteTableRow, ['аб']],
		[wide, deleteTableColumn, ['а', 'в']],
		// объединённая по вертикали
		[table('<tr><td rowspan="2">а</td><td>б[]</td></tr><tr><td>в</td></tr>'), row('below'), ['аб', 'а_', 'ав']],
		[table('<tr><td rowspan="2">а[]</td><td>б</td></tr><tr><td>в</td></tr>'), row('below'), ['аб', 'ав', '__']],
		[table('<tr><td rowspan="2">а</td><td>б[]</td></tr><tr><td>в</td></tr>'), row('above'), ['__', 'аб', 'ав']],
		[table('<tr><td rowspan="2">а</td><td>б[]</td></tr><tr><td>в</td></tr>'), deleteTableRow, ['ав']],
		[table('<tr><td>б[]</td><td rowspan="2">а</td><td>г</td></tr><tr><td>в</td><td>д</td></tr>'), deleteTableRow, ['вад']],
		[table('<tr><td rowspan="2">а</td><td>б</td></tr><tr><td>в[]</td></tr>'), deleteTableRow, ['аб']],
		[table('<tr><td rowspan="2">а[]</td><td>б</td></tr><tr><td>в</td></tr>'), column('right'), ['а_б', 'а_в']],
		// объединённая по горизонтали
		[table('<tr><td colspan="2">а</td></tr><tr><td>б[]</td><td>в</td></tr>'), column('right'), ['ааа', 'б_в']],
		[table('<tr><td colspan="2">а</td></tr><tr><td>б[]</td><td>в</td></tr>'), column('left'), ['_аа', '_бв']],
		[table('<tr><td colspan="2">а[]</td></tr><tr><td>б</td><td>в</td></tr>'), column('right'), ['аа_', 'бв_']],
		[table('<tr><td colspan="2">а</td></tr><tr><td>б[]</td><td>в</td></tr>'), deleteTableColumn, ['а', 'в']],
		[table('<tr><td colspan="2">а[]</td></tr><tr><td>б</td><td>в</td></tr>'), row('below'), ['аа', '__', 'бв']],
		// выделено несколько ячеек
		[table('<tr><td>[а</td></tr><tr><td>б]</td></tr><tr><td>в</td></tr>'), deleteTableRow, ['в']],
		[table('<tr><td>[а</td><td>б]</td><td>в</td></tr>'), deleteTableColumn, ['в']],
		// тройной клик кончает выделение в начале соседней ячейки
		[table('<tr><td>[а</td><td>]б</td></tr>'), deleteTableColumn, ['б']],
		// последняя строка и последний столбец
		[table('<tr><td>а[]</td><td>б</td></tr>'), deleteTableRow, []],
		[table('<tr><td>а[]</td></tr><tr><td>б</td></tr>'), deleteTableColumn, []]
	])('RT-32: %s', (marked, command, expected) => {
		const { root, range } = run(marked, command);

		expect(readMap(root)).toEqual(expected);
		expect(root.contains(range.startContainer)).toBe(true);
	});

	test('RT-32: новая ячейка повторяет вид соседней, но пустая и без её id', () => {
		const { result } = run(
			table('<tr id="r"><th id="a" style="color:red" class="k">а[]</th><td>б</td></tr>'),
			row('below')
		);

		expect(result).toBe(same(table(
			'<tr id="r"><th id="a" style="color:red" class="k">а</th><td>б</td></tr>'
			+ `<tr><th style="color:red" class="k">${empty}</th><td>${empty}</td></tr>`
		)));
	});

	test('RT-32: описания столбцов меняются вместе со столбцами', () => {
		const cols = '<colgroup><col style="width:30%"><col style="width:70%"></colgroup>';
		const marked = `<table>${cols}<tbody><tr><td>а</td><td>б[]</td></tr></tbody></table>`;
		const widths = (root: HTMLElement) => [...root.querySelectorAll('col')].map(({ style }) => style.width);

		expect(widths(run(marked, column('left')).root)).toEqual(['17.65%', '41.18%', '41.18%']);
		expect(widths(run(marked, deleteTableColumn).root)).toEqual(['30%']);
	});

	test.each([
		['<p>а</p>X<p>б</p>', 'б'],
		['<p>а</p>X', 'а'],
		['X', '']
	])('RT-32: после удаления таблицы курсор в соседнем тексте, %s', (around, expected) => {
		const { root, range } = run(around.replace('X', table('<tr><td>я[]</td></tr>')), deleteTable);

		expect(root.querySelector('table')).toBeNull();
		expect(root.querySelector('p')).not.toBeNull();
		expect(range.startContainer).not.toBe(root);
		expect(range.startContainer.textContent).toBe(expected);
	});

	test('RT-32: после удаления строки курсор в ячейке на её месте', () => {
		const { range } = run(table('<tr><td>а</td><td>б[]</td></tr><tr><td>в</td><td>г</td></tr>'), deleteTableRow);

		expect(range.startContainer.textContent).toBe('г');
	});
});

test('RT-33: абзац, стёртый целиком тройным кликом, остаётся строкой', () => {
	const { root, range, result } = run('<p>[а</p><p>]б</p>', deleteSelection);

	expect(result).toBe(`<p>${empty}</p><p>б</p>`);
	expect(root.firstElementChild?.contains(range.startContainer)).toBe(true);
});

test.each([
	'<ul><li>а<ul><li>[б</li><li>в]</li></ul></li><li>г</li></ul>',
	'<ul><li>а</li><ul><li>[б</li><li>в]</li></ul><li>г</li></ul>'
])('RT-33: от стёртых вложенных пунктов остаётся пустой с курсором, %s', (marked) => {
	const { root, range, result } = run(marked, deleteSelection);

	expect(result).toContain(`<ul><li>${empty}</li></ul>`);
	expect(root.contains(range.startContainer)).toBe(true);
});

describe('выделение через пустые ячейки', () => {
	const wide = '<tr><td>[а</td><td></td><td>б]</td></tr><tr><td>в</td><td></td><td>г</td></tr>';

	test.each<[string, Command, string]>([
		['<tr><td>[а</td></tr><tr><td></td></tr><tr><td>б]</td></tr><tr><td>в</td></tr>', deleteTableRow, table('<tr><td>в</td></tr>')],
		[wide, deleteTableColumn, ''],
		['<tr><td>[а</td><td>]</td></tr>', deleteTableColumn, table('<tr><td></td></tr>')],
		['<tr><td>а[]</td><td>б</td></tr><tr><td>в</td></tr>', deleteTableColumn, table('<tr><td>б</td></tr>')]
	])('RT-32: %s', (rows, command, expected) => {
		expect(run(table(rows), command).result).toBe(expected);
	});
});

test('RT-32: ячейка с rowspan=0 растягивается на новую строку сама', () => {
	const { root } = run(table('<tr><td rowspan="0">а[]</td><td>б</td></tr>'), row('below'));

	expect(readMap(root)).toEqual(['аб', 'а_']);
});

test('RT-30: пустой текстовый узел, оставшийся от правки, не получает обёртку', () => {
	const { result } = run('<p style="font-size:18px">[а]<b>б</b></p>', (root, range) => {
		root.querySelector('b')?.before('');
		setTextStyle(root, range, 'font-size', null);
	});

	expect(result).toBe(same('<p>а<b style="font-size:18px">б</b></p>'));
});

test('RT-32: над ячейкой с rowspan=0 встаёт новая ячейка', () => {
	const { root } = run(table('<tr><td rowspan="0">а[]</td><td>б</td></tr>'), row('above'));

	expect(readMap(root)).toEqual(['__', 'аб']);
});

describe('удаление через ячейки', () => {
	const three = (first: string, second: string, third: string) => table(`<tr><td>${first}</td><td>${second}</td><td>${third}</td></tr>`);

	test.each([
		[three('[а', 'б', 'в]'), three(empty, empty, empty)],
		[three('а[б', 'в', 'г]д'), three('а', empty, 'д')],
		[three('<p>а[б</p>', '<p>в</p>', '<p>г</p><p>д]е</p>'), three('<p>а</p>', empty, '<p>е</p>')],
		[`<p>а[б</p>${three('в', 'г]д', 'е')}`, `<p>а</p>${three(empty, 'д', 'е')}`],
		[`<p>[а</p>${three('б]', 'в', 'г')}`, `<p>${empty}</p>${three(empty, 'в', 'г')}`],
		[`${three('а', 'б[в', 'г')}<p>д</p><p>е]ж</p>`, `${three('а', 'б', empty)}<p>ж</p>`],
		[`${three('а', 'б', '[в')}<p>г</p>${three('д]', 'е', 'ж')}`, `${three('а', 'б', empty)}${three(empty, 'е', 'ж')}`],
		[`<p>[а</p>${three('б', 'в', 'г')}<p>д]</p>`, ''],
		[three('а[б]в', 'г', 'д'), three('ав', 'г', 'д')],
		[three('[а', ']б', 'в'), three(empty, 'б', 'в')]
	])('RT-33: %s', (marked, expected) => {
		const { root, range, result } = run(marked, deleteSelection);

		expect(result).toBe(same(expected));
		expect(range.collapsed).toBe(true);
		expect(root.contains(range.startContainer)).toBe(true);
	});

	test('RT-33: в ячейке перед выделенной картинкой лежали комментарии', () => {
		const { root, range } = open(three('<!--1--><!--2--><img src="data:,">', 'б', 'в'));
		const [first, second] = root.querySelectorAll('td');
		range.setStart(first as Node, 2);
		range.setEnd(second as Node, 1);
		deleteSelection(root, range);

		expect(same(root.innerHTML.replace(/ data-editor-filler="[^"]*"/g, ''))).toBe(same(three(empty, empty, 'в')));
		expect(first?.contains(range.startContainer)).toBe(true);
	});

	test('RT-33: курсор остаётся там, где начиналось выделение', () => {
		const { root, range } = run(three('а', '[б', 'в]'), deleteSelection);

		expect(root.querySelectorAll('td')[1]?.contains(range.startContainer)).toBe(true);
	});
});

describe('ширина столбцов', () => {
	test.each([
		[
			'<table style="width:100%"><tbody><tr><td style="width:50%">а[]</td><td style="width:50%">б</td></tr></tbody></table>',
			['33.33%', '33.33%', '33.33%']
		],
		[
			'<table style="width:100%"><tbody><tr><td style="width:60%">а[]</td><td style="width:40%">б</td></tr></tbody></table>',
			['37.5%', '37.5%', '25%']
		],
		[
			'<table style="width:100%"><tbody><tr><td width="50%">а[]</td><td width="50%">б</td></tr></tbody></table>',
			['33.33%', '33.33%', '33.33%']
		],
		[
			'<table style="width:100%"><tbody><tr><td style="width:20%">а[]</td><td style="width:20%">б</td></tr></tbody></table>',
			['20%', '20%', '20%']
		],
		[
			'<table><tbody><tr><td style="width:80px">а[]</td><td style="width:90%">б</td></tr></tbody></table>',
			['80px', '80px', '90%']
		]
	])('RT-32: новый столбец не сжимает соседние: %s', (before, widths) => {
		const { root, range } = open(before);
		insertTableColumn(root, range, 'right');

		expect([...root.querySelectorAll('td')].map((cell) => cell.style.width || cell.getAttribute('width'))).toEqual(widths);
	});

	test('RT-32: доли пересчитаны во всех строках и описаниях столбцов, вложенная таблица прежняя', () => {
		const inner = '<table><tbody><tr><td style="width:100%">в</td></tr></tbody></table>';
		const { result } = run(
			'<table><colgroup><col style="width:50%"><col style="width:50%"></colgroup><tbody>'
				+ `<tr><td colspan="2" style="width:100%">${inner}</td></tr><tr><td>а</td><td>б[]</td></tr></tbody></table>`,
			(root, range) => {
				insertTableColumn(root, range, 'right');
			}
		);

		expect(result).toBe(same(
			'<table><colgroup><col style="width:33.33%"><col style="width:33.33%"><col style="width:33.33%"></colgroup><tbody>'
				+ `<tr><td colspan="2" style="width:66.67%">${inner}</td><td><br></td></tr>`
				+ '<tr><td>а</td><td>б</td><td><br></td></tr></tbody></table>'
		));
	});
});
