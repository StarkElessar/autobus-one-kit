import { afterEach, describe, expect, test } from 'vitest';

import { caretFromPath } from './caret-from-path';
import { cleanPaste } from './clean-paste';
import { clearFormat } from './clear-format';
import { copySelection } from './copy-selection';
import { createHistory } from './create-history';
import { deleteSelection } from './delete-selection';
import { findImage } from './find-image';
import { findLink } from './find-link';
import { hasFormat } from './has-format';
import { hasList } from './has-list';
import { insertFragment } from './insert-fragment';
import { insertLineBreak } from './insert-line-break';
import { insertParagraph } from './insert-paragraph';
import { moveSelection } from './move-selection';
import { normalizeUrl } from './normalize-url';
import { placeCaret } from './place-caret';
import { rangeAtEnd } from './range-at-end';
import { readColor } from './read-color';
import { readHtml } from './read-html';
import { readLinkText } from './read-link-text';
import { removeLink } from './remove-link';
import { sanitizeHtml } from './sanitize-html';
import { setColor } from './set-color';
import { setLink } from './set-link';
import { textToFragment } from './text-to-fragment';
import { toggleFormat } from './toggle-format';
import { toggleList } from './toggle-list';
import { writeHtml } from './write-html';

type Command = (root: HTMLElement, range: Range) => void;

const roots: HTMLElement[] = [];

afterEach(() => {
	for (const root of roots.splice(0)) {
		root.remove();
	}
});

const same = (html: string): string => {
	const box = document.createElement('div');
	box.innerHTML = html;

	for (const element of box.querySelectorAll<HTMLElement>('[style]')) {
		element.style.cssText = element.style.cssText.split(';').map((part) => part.trim()).filter(Boolean).sort().join('; ');
	}

	return box.innerHTML;
};

const html = (nodes: Node): string => {
	const box = document.createElement('div');
	box.append(nodes);

	return box.innerHTML;
};

/** Ставит выделение на месте скобок. Скобки между тегами дают место в самом элементе, а не в тексте. */
const open = (marked: string): { root: HTMLElement; range: Range } => {
	const root = document.createElement('div');
	root.innerHTML = marked;
	document.body.append(root);
	roots.push(root);

	const range = document.createRange();

	for (const [symbol, edge] of [['[', 'setStart'], [']', 'setEnd']] as const) {
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

		while (walker.nextNode()) {
			const text = walker.currentNode as Text;
			const offset = text.data.indexOf(symbol);

			if (offset < 0) {
				continue;
			}

			text.deleteData(offset, 1);

			if (text.data === '') {
				const parent = text.parentNode as Node;
				const index = [...parent.childNodes].indexOf(text);
				text.remove();
				range[edge](parent, index);
			}
			else {
				range[edge](text, offset);
			}

			break;
		}
	}

	return { root, range };
};

const run = (marked: string, command: Command): { root: HTMLElement; range: Range; result: string } => {
	const { root, range } = open(marked);
	command(root, range);

	return { root, range, result: same(readHtml(root)) };
};

const type = (range: Range, text: string) => {
	const { startContainer } = range;

	if (startContainer instanceof Text) {
		startContainer.insertData(range.startOffset, text);
		range.setStart(startContainer, range.startOffset + text.length);
		range.collapse(true);
	}
	else {
		range.insertNode(document.createTextNode(text));
		range.collapse(false);
	}
};

const bold: Command = (root, range) => {
	toggleFormat(root, range, 'bold');
};
const bullets: Command = (root, range) => {
	toggleList(root, range, 'ul');
};
const numbers: Command = (root, range) => {
	toggleList(root, range, 'ol');
};
const paint = (value: string | null): Command => (root, range) => {
	setColor(root, range, 'color', value);
};
const paste = (content: string): Command => (root, range) => {
	insertFragment(root, range, sanitizeHtml(content));
};

describe('оформление', () => {
	test.each([
		['<p>а[бв]г</p>', '<p>а<strong>бв</strong>г</p>'],
		['<p><strong>а[бв]г</strong></p>', '<p><strong>а</strong>бв<strong>г</strong></p>'],
		['<p><b>а[бв]г</b></p>', '<p><b>а</b>бв<b>г</b></p>'],
		['<p>а[б<strong>в]г</strong></p>', '<p>а<strong>бвг</strong></p>'],
		['<p>а[б</p><p>в]г</p>', '<p>а<strong>б</strong></p><p><strong>в</strong>г</p>'],
		['<p><span style="font-weight:700;color:red">[аб]</span></p>', '<p><span style="color:red">аб</span></p>'],
		['<p><b style="color:red">[аб]</b></p>', '<p><span style="color:red">аб</span></p>'],
		['[аб]<br>вг', '<strong>аб</strong><br>вг'],
		['<p>[аб</p>\n<p>]вг</p>', '<p><strong>аб</strong></p>\n<p>вг</p>'],
		['[<p>аб</p><p>вг</p>]', '<p><strong>аб</strong></p><p><strong>вг</strong></p>'],
		['<p>[<img src="data:,">]</p>', '<p><img src="data:,"></p>'],
		['<ul><li>[а<ul><li>б]</li></ul></li></ul>', '<ul><li><strong>а</strong><ul><li><strong>б</strong></li></ul></li></ul>'],
		['<p style="font-weight:bold">а[б]в</p>', '<p style="font-weight:bold">а<span style="font-weight:normal">б</span>в</p>'],
		['<p><strong>[а<em>б</em>в]</strong></p>', '<p>а<em>б</em>в</p>'],
		['<p><a href="/x">а[б]</a></p>', '<p><a href="/x">а<strong>б</strong></a></p>']
	])('RT-6: жирный %s', (before, after) => {
		expect(run(before, bold).result).toBe(same(after));
	});

	test('RT-6: повторный жирный возвращает прежний HTML, выделение остаётся', () => {
		const { root, range } = run('<p>а[бв]г</p><ul><li>д</li></ul>', bold);
		expect(range.toString()).toBe('бв');
		expect(hasFormat(root, range, 'bold')).toBe(true);
		bold(root, range);
		expect(root.innerHTML).toBe('<p>абвг</p><ul><li>д</li></ul>');
		expect(range.toString()).toBe('бв');
	});

	test('RT-6: курсив ложится внутрь жирного, подчёркнутый тегом u', () => {
		const { root, range } = run('<p>[аб]</p>', bold);
		toggleFormat(root, range, 'italic');
		toggleFormat(root, range, 'underline');
		expect(root.innerHTML).toBe('<p><strong><em><u>аб</u></em></strong></p>');
		toggleFormat(root, range, 'italic');
		expect(root.innerHTML).toBe('<p><strong><u>аб</u></strong></p>');
	});

	test('RT-6: прежнее подчёркивание стилем снимается', () => {
		const { result } = run('<p><span style="text-decoration:underline;color:red">[аб]</span></p>', (root, range) => {
			toggleFormat(root, range, 'underline');
		});
		expect(result).toBe(same('<p><span style="color:red">аб</span></p>'));
	});

	test('RT-6: без выделения оформляется то, что напечатают', () => {
		const { root, range } = open('<p>абв[]</p>');
		bold(root, range);
		expect(readHtml(root)).toBe('<p>абв</p>');
		expect(hasFormat(root, range, 'bold')).toBe(true);
		type(range, 'г');
		bold(root, range);
		type(range, 'д');
		expect(readHtml(root)).toBe('<p>абв<strong>г</strong>д</p>');
	});

	test('RT-6: включили и выключили без набора: следов нет', () => {
		const { root, range } = open('<p>а[]б</p>');
		bold(root, range);
		bold(root, range);
		type(range, 'я');
		expect(readHtml(root)).toBe('<p>аяб</p>');
	});

	test.each([
		['<p>[аб]</p>', '#ff0000', '<p><span style="color:#ff0000">аб</span></p>'],
		['<p><span style="color:blue">а[б]в</span></p>', '#ff0000',
			'<p><span style="color:blue">а</span><span style="color:#ff0000">б</span><span style="color:blue">в</span></p>'],
		['<p><span style="background-color:yellow">[аб]</span></p>', '#ff0000',
			'<p><span style="background-color:yellow;color:#ff0000">аб</span></p>'],
		['<p><span style="color:blue">[аб]</span></p>', null, '<p>аб</p>'],
		['<p><font color="red">[аб]</font></p>', null, '<p>аб</p>']
	])('RT-8: цвет %s %s', (before, value, after) => {
		expect(run(before, paint(value)).result).toBe(same(after));
	});

	test('RT-8: цвет под курсором', () => {
		const { root, range } = open('<p><span style="color:red">а[]б</span></p>');
		expect(readColor(root, range, 'color')).toBe('#ff0000');
		expect(readColor(root, range, 'background-color')).toBeNull();
	});
});

describe('списки', () => {
	test.each([
		['<p>[аб</p><p>вг]</p>', '<ul><li>аб</li><li>вг</li></ul>'],
		['[аб<br>вг<br>де]', '<ul><li>аб</li><li>вг</li><li>де</li></ul>'],
		['аб<br>в[]г<br>де', 'аб<ul><li>вг</li></ul>де'],
		['<p>аб<br>в[]г</p>', '<p>аб</p><ul><li>вг</li></ul>'],
		['<p><strong>[аб<br>вг]</strong></p>', '<ul><li><strong>аб</strong></li><li><strong>вг</strong></li></ul>'],
		['<ul><li>[аб</li><li>вг]</li></ul>', '<p>аб</p><p>вг</p>'],
		['<ul><li>а</li><li>[]б</li><li>в</li></ul>', '<ul><li>а</li></ul><p>б</p><ul><li>в</li></ul>'],
		['<ul><li>а</li></ul><p>[]б</p>', '<ul><li>а</li><li>б</li></ul>'],
		['<ul><li>а</li></ul>\n<p>[]б</p>\n<ul><li>в</li></ul>', '<ul><li>а</li><li>б</li><li>в</li></ul>\n\n'],
		['<ul><li>а<ul><li>[]б</li></ul></li></ul>', '<ul><li>а</li></ul><p>б</p>'],
		['<ul><li>а<ul><li>[]б</li><li>в</li></ul></li></ul>', '<ul><li>а</li></ul><p>б</p><ul><li>в</li></ul>'],
		['<ul><li>[а<ul><li>б]</li></ul></li></ul>', '<p>а</p><p>б</p>'],
		['<ol><li>[]а</li><li>б</li></ol>', '<ul><li>а</li><li>б</li></ul>'],
		['<p>[а</p><ol><li>б]</li></ol>', '<ul><li>а</li><li>б</li></ul>'],
		['<table><tbody><tr><td>[]аб</td></tr></tbody></table>', '<table><tbody><tr><td><ul><li>аб</li></ul></td></tr></tbody></table>'],
		['<p>[аб</p><p>]вг</p>', '<ul><li>аб</li></ul><p>вг</p>'],
		['<div><p>[]а</p><p>б</p></div>', '<div><ul><li>а</li></ul><p>б</p></div>'],
		['<ul><li><p>[]а</p></li></ul>', '<p>а</p>'],
		['<ul><li>а</li><li>[]б<ul><li>в</li></ul></li><li>г</li></ul>', '<ul><li>а</li></ul><p>б</p><ul><li>в</li><li>г</li></ul>'],
		['<p>[а</p><!--x--><p>б]</p>', '<ul><li>а</li></ul><!--x--><ul><li>б</li></ul>']
	])('RT-7: маркированный %s', (before, after) => {
		expect(run(before, bullets).result).toBe(same(after));
	});

	test('RT-7: пустой редактор, печать попадает в пункт', () => {
		const { root, range } = open('');
		range.setStart(root, 0);
		bullets(root, range);
		expect(root.querySelectorAll('ul > li > br')).toHaveLength(1);
		expect(readHtml(root)).toBe('');
		type(range, 'я');
		expect(readHtml(root)).toBe('<ul><li>я</li></ul>');
	});

	test('RT-7: туда и обратно, вид списка, выделение', () => {
		const { root, range } = run('<p>[аб</p><p>вг]</p>', numbers);
		expect(root.innerHTML).toBe('<ol><li>аб</li><li>вг</li></ol>');
		expect(range.toString()).toBe('абвг');
		expect(hasList(root, range, 'ol')).toBe(true);
		expect(hasList(root, range, 'ul')).toBe(false);
		numbers(root, range);
		expect(root.innerHTML).toBe('<p>аб</p><p>вг</p>');
		expect(range.toString()).toBe('абвг');
	});
});

describe('очистка', () => {
	test.each([
		[
			'[<h2 class="a" style="color:red">Заг</h2><ul><li><b>один</b></li></ul><p align="center"><a href="/x">сс</a><sup>2</sup></p>]',
			'<h2>Заг</h2><p>один</p><p><a href="/x">сс</a>2</p>'
		],
		['<p class="a"><b>а[б]в</b></p>', '<p><b>а</b>б<b>в</b></p>'],
		['<p class="a"><b>а[]б</b> <i>в</i></p><p><b>г</b></p>', '<p>аб в</p><p><b>г</b></p>'],
		[
			'[<table class="t"><tbody><tr style="x:y"><td style="width:1px">я</td></tr></tbody></table>]',
			'<table><tbody><tr><td>я</td></tr></tbody></table>'
		],
		[
			'<table class="t"><tbody><tr><td class="q">[я]</td><td class="w">ю</td></tr></tbody></table>',
			'<table class="t"><tbody><tr><td>я</td><td class="w">ю</td></tr></tbody></table>'
		],
		['<p><b>первая<br>вто[]рая</b><br><i>третья</i></p>', '<p>первая<br>вторая<br>третья</p>'],
		['<p><b>а</b></p><b>б<br>в[]</b><p><b>г</b></p>', '<p><b>а</b></p>б<br>в<p><b>г</b></p>']
	])('RT-9: %s', (before, after) => {
		expect(run(before, clearFormat).result).toBe(same(after));
	});
});

describe('строки и абзацы', () => {
	test.each([
		['<p>аб[]</p>', '<p>аб<br>я</p>'],
		['а[б]в', 'а<br>яв'],
		['<ul><li>аб[]</li></ul>', '<ul><li>аб<br>я</li></ul>'],
		['<p><strong>аб[]</strong></p>', '<p><strong>аб<br>я</strong></p>'],
		['<p>а[б</p><p>в]г</p>', '<p>а<br>яг</p>'],
		['аб[]<ul><li>в</li></ul>', 'аб<br>я<ul><li>в</li></ul>']
	])('RT-5: Enter %s', (before, after) => {
		const { root, range } = run(before, insertLineBreak);
		type(range, 'я');
		expect(readHtml(root)).toBe(after);
	});

	test('RT-5: Enter дважды: пустая строка остаётся, служебного нет', () => {
		const { root, range } = run('<p>а[]</p>', insertLineBreak);
		insertLineBreak(root, range);
		expect(readHtml(root)).toBe('<p>а<br><br></p>');
		type(range, 'я');
		expect(readHtml(root)).toBe('<p>а<br><br>я</p>');
	});

	test.each([
		['<p>аб[]вг</p>', '<p>аб</p><p>явг</p>'],
		['а[]б', '<p>а</p><p>яб</p>'],
		['аб<br>в[]г<br>де', '<p>аб<br>в</p><p>яг<br>де</p>'],
		['<h2>аб[]</h2>', '<h2>аб</h2><p>я</p>'],
		['<ul><li>аб[]</li></ul>', '<ul><li>аб</li><li>я</li></ul>'],
		['<ul><li>аб</li><li>[]<br></li></ul>', '<ul><li>аб</li></ul><p>я</p>'],
		['<ul><li>а</li><li>[]<br></li><li>б</li></ul>', '<ul><li>а</li></ul><p>я</p><ul><li>б</li></ul>'],
		['<p><strong>аб[]</strong></p>', '<p><strong>аб</strong></p><p><strong>я</strong></p>'],
		['<p><a href="/x">аб[]</a></p>', '<p><a href="/x">аб</a></p><p>я</p>'],
		['<div id="q">аб[]вг</div>', '<div id="q">аб</div><div>явг</div>'],
		['<ul><li><p>а[]б</p></li></ul>', '<ul><li><p>а</p></li><li><p>яб</p></li></ul>'],
		['<blockquote>а[]б</blockquote>', '<blockquote><p>а</p><p>яб</p></blockquote>'],
		['<p>[]аб</p>', '<p><br></p><p>яаб</p>'],
		['<p>[а</p><p>б]в</p>', '<p><br></p><p>яв</p>'],
		['<p>а[]<!--x-->б</p>', '<p>а</p><p>я<!--x-->б</p>'],
		['<ul><li>аб[]<ul><li>вг</li></ul></li></ul>', '<ul><li>аб</li><li>я<ul><li>вг</li></ul></li></ul>'],
		['<ul><li>а[]б<ul><li>вг</li></ul></li></ul>', '<ul><li>а</li><li>яб<ul><li>вг</li></ul></li></ul>']
	])('RT-5: Shift+Enter %s', (before, after) => {
		const { root, range } = run(before, insertParagraph);
		type(range, 'я');
		expect(readHtml(root)).toBe(after);
	});

	test('RT-5: Shift+Enter в пустом редакторе', () => {
		const { root, range } = open('');
		range.setStart(root, 0);
		insertParagraph(root, range);
		type(range, 'я');
		expect(readHtml(root)).toBe('<p><br></p><p>я</p>');
	});
});

describe('удаление', () => {
	test.each([
		['<h2>аб[</h2><p>]вг</p>', '<h2>аб|вг</h2>'],
		['<p>аб[</p><h2>]вг</h2>', '<p>аб|вг</p>'],
		['<h2>а[б</h2><p>в]г</p>', '<h2>а|г</h2>'],
		['<p>аб[</p><ul><li>]вг</li><li>д</li></ul>', '<p>аб|вг</p><ul><li>д</li></ul>'],
		['<p>аб[</p><ul><li>]вг<ul><li>д</li></ul></li></ul>', '<p>аб|вг</p><ul><li>д</li></ul>'],
		['<ul><li>аб[</li><li>]вг<ul><li>д</li></ul></li></ul>', '<ul><li>аб|вг<ul><li>д</li></ul></li></ul>'],
		['<ul><li>а[<ul><li>]б</li><li>в</li></ul></li></ul>', '<ul><li>а|б<ul><li>в</li></ul></li></ul>'],
		['<p>[<br></p><h2>]вг</h2>', '<h2>|вг</h2>'],
		['<p>аб[</p><p>]<br></p><p>в</p>', '<p>аб|</p><p>в</p>'],
		['<p>[<br></p><p>]<br></p>', '<p>|</p>'],
		['<h2>[Заг</h2><p>те]кст</p>', '<p>|кст</p>'],
		['<h2>[Заг</h2><p>текст]</p>', '<h2>|</h2>'],
		['аб[<p>]вг</p>де', 'аб|вг<br>де'],
		['<p>аб[</p>]вг<br>де', '<p>аб|вг</p>де'],
		['<p>а<strong>[б</strong></p><p><em>в]</em>г</p>', '<p>а|г</p>'],
		['<p><strong>а[б</strong></p><p>в]г</p>', '<p><strong>а|</strong>г</p>'],
		['<p>[аб</p><p>]вг</p>', '<p>|</p><p>вг</p>'],
		[
			'<table><tbody><tr><td>а[б</td><td>в]г</td></tr></tbody></table>',
			'<table><tbody><tr><td>а|</td><td>г</td></tr></tbody></table>'
		],
		['<p>а[б</p><table><tbody><tr><td>я</td></tr></tbody></table><p>в]г</p>', '<p>а|г</p>'],
		['<ul><li>а[б</li></ul><p>в]г</p><p>д</p>', '<ul><li>а|г</li></ul><p>д</p>'],
		[
			'<p>аб[</p>]<table><tbody><tr><td>вг</td></tr></tbody></table>',
			'<p>аб|</p><table><tbody><tr><td>вг</td></tr></tbody></table>'
		],
		[
			'<p>[аб</p><table><tbody><tr><td>в]г</td></tr></tbody></table>',
			'<p>|</p><table><tbody><tr><td>г</td></tr></tbody></table>'
		]
	])('RT-2: %s', (before, after) => {
		const { root, range } = open(before);
		deleteSelection(root, range);
		type(range, '|');
		expect(readHtml(root)).toBe(after);
	});

	test('RT-18: кусок переезжает вместе с оформлением, абзацы склеиваются', () => {
		const { root, range } = open('<p>где</p><p><a href="/x"><strong>а[б</strong></a></p><p>в]г</p>');
		const place = document.createRange();
		place.setStart(root.querySelector('p')?.firstChild as Text, 1);
		expect(html(copySelection(root, range))).toBe('<p><a href="/x"><strong>б</strong></a></p><p>в</p>');
		moveSelection(root, place, range);
		type(place, '|');
		expect(readHtml(root)).toBe('<p>г<a href="/x"><strong>б</strong></a></p><p>в|де</p><p><a href="/x"><strong>а</strong></a>г</p>');
	});

	test('RT-18: место внутри самого куска ничего не меняет', () => {
		const { root, range } = open('<p>[абв]</p>');
		const place = document.createRange();
		place.setStart(root.querySelector('p')?.firstChild as Text, 1);
		moveSelection(root, place, range);
		expect(root.innerHTML).toBe('<p>абв</p>');
	});

	test.each([
		['<p>а</p>', '<p>а|</p>'],
		['<p>а<br></p>\n', '<p>а|<br></p>\n'],
		['<p>а</p><ul><li>б</li></ul>', '<p>а</p><ul><li>б</li></ul>|'],
		['а', 'а|'],
		['<p><a href="/x">а</a></p>', '<p><a href="/x">а</a>|</p>'],
		['<p>а</p><!--x-->', '<p>а|</p><!--x-->']
	])('RT-19: конец текста %s', (before, after) => {
		const { root } = open(before);
		type(rangeAtEnd(root), '|');
		expect(readHtml(root)).toBe(after);
	});
});

describe('вставка', () => {
	test.each([
		['<p>а[]б</p>', '<p>X</p>', '<p>аX|б</p>'],
		['<p>а[]б</p>', '<p>X</p><p>Y</p>', '<p>аX</p><p>Y|б</p>'],
		['<p>а[]б</p>', '<ul><li>X</li></ul>', '<p>а</p><ul><li>X|</li></ul><p>б</p>'],
		['<ul><li>а[]</li></ul>', '<ul><li>X</li><li>Y</li></ul>', '<ul><li>а</li><li>X</li><li>Y|</li></ul>'],
		['<ul><li>а[]</li></ul>', '<p>X</p><p>Y</p>', '<ul><li>аX<br>Y|</li></ul>'],
		['', '<h2>X</h2><p>Y</p>', '<h2>X</h2><p>Y|</p>'],
		['<p>а[]</p>', '<h2>X</h2><p>Y</p>', '<p>аX</p><p>Y|</p>'],
		['<p>[]<br></p><p>б</p>', '<h2>X</h2>', '<h2>X|</h2><p>б</p>'],
		['<p>а[бв]г</p>', '<b>X</b>', '<p>а<b>X|</b>г</p>'],
		['а[]б', '<p>X</p><p>Y</p>', '<p>аX</p><p>Y|б</p>'],
		['<p>[а</p><p>б]</p>', 'X', '<p>X|</p>'],
		['<p>а[]б</p>', 'X<p>Y</p>', '<p>аX</p><p>Y|б</p>'],
		['<p>а[]</p>', '<table><tbody><tr><td>X</td></tr></tbody></table>', '<p>а</p><table><tbody><tr><td>X|</td></tr></tbody></table>']
	])('RT-19: %s + %s', (before, content, after) => {
		const { root, range } = open(before);

		if (before === '') {
			range.setStart(root, 0);
		}

		paste(content)(root, range);
		type(range, '|');
		expect(readHtml(root)).toBe(after);
	});

	test('RT-14: простой текст строками, скобки остаются буквами', () => {
		const { result } = run('<p>а[]</p>', (root, range) => {
			insertFragment(root, range, textToFragment('X <b>\r\nY\n'));
		});
		expect(result).toBe('<p>аX &lt;b&gt;<br>Y</p>');
	});

	test('RT-14: отступы и таблица через табуляцию не схлопываются', () => {
		expect(textToFragment('  а  б\tв').textContent.replace(/\u00A0/g, '_')).toBe('_ а _б _ _в');
	});

	test.each([
		['<div style="color:red">а</div><div><span class="q">б</span></div>', '<p>а</p><p>б</p>'],
		['<b style="font-weight:normal"><p dir="ltr">а <strong>б</strong></p></b>', '<p>а <strong>б</strong></p>'],
		['<!--StartFragment--><font color="red">а</font><!--EndFragment-->', 'а'],
		[
			'<img src="file:///c:/1.png"><img src="https://site.test/1.png" onerror="x()" class="q" width="5">',
			'<img src="https://site.test/1.png" width="5">'
		],
		[
			'<table class="t"><tbody><tr><td style="x:y" colspan="2">а</td></tr></tbody></table>',
			'<table><tbody><tr><td colspan="2">а</td></tr></tbody></table>'
		],
		['<div><div>а</div><ul><li><div>б</div></li></ul></div>', '<p>а</p><ul><li>б</li></ul>'],
		['<style>p{color:red}</style><p>а\n  б</p>', '<p>а б</p>'],
		['<a name="x">а</a><a href="/y" id="q">б</a>', 'а<a href="/y">б</a>'],
		[
			'<b style="font-weight:normal"><p><span style="font-weight:700">Ж</span> <span style="font-style:italic">К</span></p></b>',
			'<p><strong>Ж</strong> <em>К</em></p>'
		],
		['<span style="font-weight:700">а</span><span style="font-weight:700;color:red">б</span>', '<strong>аб</strong>'],
		['<p><span style="text-decoration:underline">П</span></p>', '<p><u>П</u></p>'],
		['<p style="font-weight:bold">а<span style="font-weight:400">б</span></p>', '<p><strong>а</strong>б</p>'],
		[
			'<h2><span style="font-weight:700">З</span></h2><a href="/x"><span style="text-decoration:underline">с</span></a>',
			'<h2>З</h2><a href="/x">с</a>'
		],
		[
			'<table><tbody><tr><td><div>X</div><div>Y</div>Z</td></tr></tbody></table>',
			'<table><tbody><tr><td>X<br>Y<br>Z</td></tr></tbody></table>'
		],
		['<ul><li>А<div>X</div><div>Y</div><ul><li>Б</li></ul></li></ul>', '<ul><li>А<br>X<br>Y<ul><li>Б</li></ul></li></ul>'],
		['<ul><li>а<div></div></li></ul>', '<ul><li>а</li></ul>'],
		['<ul><li>X<div><br></div>Y</li></ul>', '<ul><li>X<br><br>Y</li></ul>'],
		['<ul><li><div>X</div><div><br></div><div>Y<br></div><div>Z</div></li></ul>', '<ul><li>X<br><br>Y<br>Z</li></ul>'],
		['<section>X</section><section>Y</section>', '<p>X</p><p>Y</p>']
	])('RT-14: %s', (before, after) => {
		expect(html(cleanPaste(before))).toBe(after);
	});

	test('RT-14: списки из Word', () => {
		const item = (level: number, sign: string, text: string) => [
			`<p class=MsoListParagraphCxSpMiddle style='mso-list:l0 level${String(level)} lfo1'><![if !supportLists]>`,
			`<span style='font-family:Symbol'><span style='mso-list:Ignore'>${sign}`,
			'<span style=\'font:7.0pt "Times New Roman"\'>&nbsp;&nbsp; </span></span></span>',
			`<![endif]>${text}<o:p></o:p></p>`
		].join('');
		const source = [
			'<p class=MsoNormal>До</p>', item(1, '·', 'один'), item(2, 'o', 'внутри'), item(1, '·', 'два'),
			'<p class=MsoNormal>Между</p>', item(1, '1.', 'раз'), item(1, '2.', 'два')
		].join('\n');

		expect(html(cleanPaste(source))).toBe(
			'<p>До</p><ul><li>один<ul><li>внутри</li></ul></li><li>два</li></ul><p>Между</p><ol><li>раз</li><li>два</li></ol>'
		);
	});
});

describe('ссылки и картинки', () => {
	const link = (text: string | null, blank = true): Command => (root, range) => {
		setLink(root, range, { href: 'https://site.ru', text, title: '', blank });
	};
	const attributes = 'href="https://site.ru" target="_blank"';

	test.each([
		['<p>а[б]в</p>', null, `<p>а<a ${attributes}>б</a>в</p>`],
		['<p>а[]в</p>', 'б', `<p>а<a ${attributes}>б</a>в</p>`],
		['<p>а[]в</p>', '', `<p>а<a ${attributes}>https://site.ru</a>в</p>`],
		['<p>а[б]в</p>', 'г', `<p>а<a ${attributes}>г</a>в</p>`],
		['<p>[а<b>б</b>]</p>', null, `<p><a ${attributes}>а<b>б</b></a></p>`],
		['<p>[а</p><p>б]</p>', null, `<p><a ${attributes}>а</a></p><p><a ${attributes}>б</a></p>`],
		['<p>[<img src="x.png">]</p>', null, `<p><a ${attributes}><img src="x.png"></a></p>`],
		['<p><a href="/x" class="q">а[]<b>б</b></a></p>', null, '<p><a href="https://site.ru" class="q" target="_blank">а<b>б</b></a></p>'],
		['<p>[а<a href="/x">б</a>]</p>', null, `<p><a ${attributes}>аб</a></p>`]
	])('RT-10: %s %s', (before, text, after) => {
		expect(run(before, link(text)).result).toBe(after);
	});

	test('RT-10: чужой target остаётся, _blank снимается', () => {
		expect(run('<a href="/x" target="_top">[а]</a>', link(null, false)).result).toBe('<a href="https://site.ru" target="_top">а</a>');
		expect(run('<a href="/x" target="_blank">[а]</a>', link(null, false)).result).toBe('<a href="https://site.ru">а</a>');
	});

	test('RT-10: ссылка под курсором, её текст и удаление', () => {
		const { root, range } = open('<p>а<a href="/x">б[]в</a></p>');
		expect(findLink(root, range)?.getAttribute('href')).toBe('/x');
		expect(readLinkText(root, range)).toBe('бв');
		removeLink(root, range);
		expect(root.innerHTML).toBe('<p>абв</p>');
	});

	test.each([
		['site.ru/a b', 'https://site.ru/a b'],
		[' name@site.ru ', 'mailto:name@site.ru'],
		['/page', '/page'],
		['#x', '#x'],
		['tel:+79123456789', 'tel:+79123456789'],
		['localhost:8080/x', 'https://localhost:8080/x'],
		['javascript:alert(1)', null],
		['java\nscript:alert(1)', null],
		[' JaVaScRiPt:alert(1)', null],
		['data:text/html,x', null],
		['vbscript:x', null],
		['  ', null]
	])('RT-10: адрес %j', (text, expected) => {
		expect(normalizeUrl(text)).toBe(expected);
	});

	test('RT-11: картинка находится, только когда выделена одна она', () => {
		const { root, range } = open('<p>а<img src="x.png">б</p>');
		range.selectNode(root.querySelector('img') as HTMLImageElement);
		expect(findImage(root, range)?.getAttribute('src')).toBe('x.png');
		range.selectNodeContents(root);
		expect(findImage(root, range)).toBeNull();
	});
});

describe('значение', () => {
	test.each([
		'<table border="1" class="q"><thead><tr><th scope="col">а</th></tr></thead></table>',
		'<video width="5" id="video1" src="/v" preload="none" controls=""></video>',
		'<select id="s1" class="speed"><option>1X</option></select>',
		'<div class="a"><div style="margin: 1px">а</div></div>&nbsp;&lt;b&gt;',
		'<a href="tg://resolve?domain=x" target="_blank">а</a>',
		'<iframe src="https://site.test/map" width="10" allowfullscreen=""></iframe>',
		'<p><br></p><p>а</p>',
		'<p></p><p>а</p><table><tbody><tr><td></td></tr></tbody></table>',
		'<!--noindex--><p>а<!--x--></p><!--/noindex-->',
		'<noindex><a href="/x">а</a></noindex>',
		'<img srcset="https://site.test/1.png 1x, /2.png 2x, data:image/png;base64,AAAA 3x" src="/1.png">'
	])('RT-4: остаётся как было: %s', (source) => {
		const { root } = open('');
		writeHtml(root, source);
		expect(readHtml(root)).toBe(source);
		expect(root.querySelector('iframe[src]')).toBeNull();
	});

	test.each([
		['<p onclick="x()">а<script>x()</script></p>', '<p>а</p>'],
		['<style>p{color:red}</style>а', 'а'],
		['<a href="javascript:x()">а</a>', '<a>а</a>'],
		['<iframe src="javascript:x()"></iframe>', '<iframe></iframe>'],
		['<iframe data-editor-src="javascript:x()" srcdoc="<script>x()</script>"></iframe>', '<iframe></iframe>'],
		['<svg onload="x()"></svg>а', '<svg></svg>а'],
		['<img src="/1.png" srcset="https://site.test/1.png 1x, javascript:x() 2x">', '<img src="/1.png">'],
		['<p data-editor-src="https://site.test/v">а</p>', '<p>а</p>'],
		['<iframe data-editor-src="https://site.test/v"></iframe>', '<iframe src="https://site.test/v"></iframe>'],
		['<iframe data-editor-src="java\nscript:x()"></iframe>', '<iframe></iframe>']
	])('RT-4: вырезано: %s', (source, expected) => {
		const { root } = open('');
		writeHtml(root, source);
		expect(readHtml(root)).toBe(expected);
	});

	test.each([
		'',
		'<p><br></p>',
		'<p>&nbsp; </p>',
		'<ul><li><br></li></ul>',
		'<p><strong>\uFEFF</strong></p>'
	])('RT-3: пусто: %j', (source) => {
		const { root } = open('');
		root.innerHTML = source;
		expect(readHtml(root)).toBe('');
	});
});

describe('место курсора', () => {
	test.each([
		['start', '<!--x-->аб'],
		['end', 'аб<!--x-->']
	] as const)('RT-4: в комментарий курсор не встаёт, %s', (edge, inner) => {
		const { root } = open(`<p>${inner}</p>`);
		const range = document.createRange();
		placeCaret(range, root, edge);
		expect(range.startContainer.nodeName).toBe('P');
	});

	test.each([
		[[0, 0, 1], 'а', '<p>а|б</p><p>вг</p>'],
		[[1], 'аб', '<p>аб</p><p>|вг</p>'],
		[[5], 'абвг', '<p>аб</p><p>вг|</p>'],
		[[1, 0, 9], 'абвгде', '<p>аб</p><p>вг|</p>'],
		[[0, 3], 'абв', '<p>аб</p><p>в|г</p>'],
		[[1, 0, 1], 'аб', '<p>аб|</p><p>вг</p>'],
		[[0, 0, 1], 'где', '<p>а|б</p><p>вг</p>']
	])('RT-2: после замены текста %j, до курсора было %j', (path, before, after) => {
		const { root } = open('<p>аб</p><p>вг</p>');
		type(caretFromPath(root, path, before), '|');
		expect(readHtml(root)).toBe(after);
	});
});

describe('история', () => {
	test('RT-13: назад и вперёд вместе с выделением', () => {
		const { root, range } = open('<p>а[бв]г</p>');
		const history = createHistory(root);
		history.record('command', range);
		bold(root, range);
		const undone = history.undo(range);
		expect(root.innerHTML).toBe('<p>абвг</p>');
		expect(undone?.toString()).toBe('бв');
		const redone = history.redo(undone);
		expect(root.innerHTML).toBe('<p>а<strong>бв</strong>г</p>');
		expect(redone?.toString()).toBe('бв');
		expect(history.redo(redone)).toBeNull();
	});

	test('RT-13: набор подряд это один шаг, удаление уже другой', () => {
		const { root, range } = open('<p>а[]</p>');
		const history = createHistory(root);

		for (const letter of 'бвг') {
			history.record('type', range);
			type(range, letter);
		}

		history.record('delete', range);
		(range.startContainer as Text).deleteData(3, 1);
		const last = history.undo(range);
		expect(root.textContent).toBe('абвг');
		history.undo(last);
		expect(root.textContent).toBe('а');
	});

	test('RT-13: помнит сто последних шагов', () => {
		const { root, range } = open('<p>[]</p>');
		const history = createHistory(root);

		for (let step = 1; step <= 120; step++) {
			history.record('command', range);
			root.textContent = String(step);
		}

		let steps = 0;

		while (history.undo(null)) {
			steps++;
		}

		expect(steps).toBe(100);
		expect(root.textContent).toBe('20');
	});
});

test('RT-6: тысяча абзацев оформляется без заметной задержки', () => {
	const { root, range } = open('');
	root.innerHTML = '<p>раз <em>два</em> три</p>'.repeat(1000);
	range.selectNodeContents(root);
	const start = performance.now();
	bold(root, range);
	expect(performance.now() - start).toBeLessThan(400);
	expect(root.querySelectorAll('strong')).toHaveLength(3000);
});

test('RT-5: команды не выходят за редактор', () => {
	const { root } = open('<p>а</p>');
	const outer = document.createElement('p');
	outer.textContent = 'снаружи';
	document.body.append(outer);
	roots.push(outer);
	const range = document.createRange();
	range.selectNodeContents(outer);

	for (const command of [bold, bullets, paint('#ff0000'), clearFormat, insertLineBreak, insertParagraph, paste('x')]) {
		command(root, range);
	}

	expect(outer.outerHTML).toBe('<p>снаружи</p>');
	expect(root.innerHTML).toBe('<p>а</p>');
});
