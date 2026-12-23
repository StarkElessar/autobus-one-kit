import '#styles/tokens.css';

import { type ComponentProps } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { touch } from '#internal/touch-test-utils';
import { applyTheme } from '#storybook/themes';

import { editorContent, expectHtml, lastValue, selectByBrackets, waitFrame, watchBlur } from './editor-test-utils';
import { Editor, fullEditorTools } from './index';

type Props = Partial<ComponentProps<typeof Editor>>;

const onValueChange = vi.fn<(value: string) => void>();
const tool = (name: string) => page.getByRole('button', { name, exact: true });
const menu = () => page.getByRole('menu');
const menuItem = (name: string) => page.getByRole('menuitem', { name, exact: true });
const buttonText = (name: string) => tool(name).element().textContent.trim();

const renderEditor = (props: Props = {}) => render(
	<Editor tools='full' onValueChange={onValueChange} {...props}/>
);

const open = async (html: string, props: Props = {}) => {
	await renderEditor({ defaultValue: html, ...props });

	if (html.includes('[') && html.includes(']')) {
		await selectByBrackets();
	}
};

const clickTool = async (name: string) => {
	await tool(name).click();
	await waitFrame();
};

const choose = async (toolName: string, itemName: string) => {
	await clickTool(toolName);
	await menuItem(itemName).click();
	await waitFrame();
};

const undo = async () => {
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
};

const fullLabels = [
	'Формат',
	'Шрифт',
	'Размер',
	'Жирный',
	'Курсив',
	'Подчёркнутый',
	'Зачёркнутый',
	'Нижний индекс',
	'Верхний индекс',
	'Цвет текста',
	'Цвет фона',
	'Очистить формат',
	'По левому краю',
	'По центру',
	'По правому краю',
	'По ширине',
	'Нумерованный список',
	'Маркированный список',
	'Уменьшить отступ',
	'Увеличить отступ',
	'Ссылка',
	'Снять ссылку',
	'Картинка',
	'Таблица',
	'HTML',
	'Markdown',
	'Печать'
];

interface PrintCapture {
	printed: string[];
	mainPrints: number[];
	restore: () => void;
}

/** Перехватывает печать внутри отдельного iframe и печать основной страницы. */
/** `isEndless`: браузер не сообщает, что печать закончилась. */
const capturePrint = (isEndless = false): PrintCapture => {
	const printed: string[] = [];
	const mainPrints: number[] = [];
	const mainPrint = vi.spyOn(window, 'print').mockImplementation(() => {
		mainPrints.push(1);
	});
	const descriptor = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow');
	const patched = new WeakSet<Window>();

	if (descriptor?.get) {
		Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
			configurable: true,
			get(this: HTMLIFrameElement): Window | null {
				const frameWindow = (descriptor.get?.call(this) as Window | null | undefined) ?? null;

				if (frameWindow && !patched.has(frameWindow)) {
					patched.add(frameWindow);
					frameWindow.print = () => {
						printed.push(frameWindow.document.documentElement.outerHTML);

						if (!isEndless) {
							frameWindow.dispatchEvent(new Event('afterprint'));
						}
					};
				}

				return frameWindow;
			}
		});
	}

	return {
		printed,
		mainPrints,
		restore: () => {
			mainPrint.mockRestore();

			if (descriptor) {
				Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', descriptor);
			}
		}
	};
};

const printEditor = async () => {
	const capture = capturePrint();

	try {
		await clickTool('Печать');
		await expect.poll(() => capture.printed.length, { timeout: 3000 }).toBeGreaterThan(0);
		await expect.poll(() => document.querySelectorAll('iframe').length, { timeout: 3000 }).toBe(0);
		expect(capture.mainPrints).toEqual([]);

		return capture.printed;
	}
	finally {
		capture.restore();
	}
};

beforeEach(async () => {
	vi.clearAllMocks();
	applyTheme('classic');
	await page.viewport(1000, 800);
});

test.each([
	{ variant: 'tools="full"', props: {} },
	{ variant: 'fullEditorTools', props: { tools: fullEditorTools } }
])('RT-25: $variant даёт полный набор кнопок в нужном порядке', async ({ props }) => {
	await open('<p>аб</p>', props);
	const buttons = Array.from(page.getByRole('toolbar').element().querySelectorAll('button'));

	expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(fullLabels);
	expect(buttons.map((button) => button.getAttribute('title'))).toEqual(fullLabels);
});

test('RT-25: tools принимает новый набор и порядок', async () => {
	await open('<p>аб</p>', { tools: ['alignCenter', 'strikethrough', 'table'] as const });
	const buttons = Array.from(page.getByRole('toolbar').element().querySelectorAll('button'));

	expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
		'По центру',
		'Зачёркнутый',
		'Таблица'
	]);
});

test.each([
	{ toolName: 'Зачёркнутый', before: '<p>[аб]</p>', after: '<p><s>аб</s></p>' },
	{ toolName: 'Нижний индекс', before: '<p>[аб]</p>', after: '<p><sub>аб</sub></p>' },
	{ toolName: 'Верхний индекс', before: '<p>[аб]</p>', after: '<p><sup>аб</sup></p>' }
])('RT-26: $toolName оформляет выделение и отменяется одним шагом', async ({ toolName, before, after }) => {
	await open(before);
	await clickTool(toolName);
	expectHtml(lastValue(onValueChange), after);
	await undo();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
});

test.each([
	{
		toolName: 'Зачёркнутый',
		before: '<p><s>а[бв]г</s></p>',
		after: '<p><s>а</s>бв<s>г</s></p>'
	},
	{
		toolName: 'Нижний индекс',
		before: '<p><sub>а[бв]г</sub></p>',
		after: '<p><sub>а</sub>бв<sub>г</sub></p>'
	},
	{
		toolName: 'Верхний индекс',
		before: '<p><sup>а[бв]г</sup></p>',
		after: '<p><sup>а</sup>бв<sup>г</sup></p>'
	}
])('RT-26: $toolName снимает оформление с выделенного', async ({ toolName, before, after }) => {
	await open(before);
	await clickTool(toolName);
	expectHtml(lastValue(onValueChange), after);
});

test.each([
	{ toolName: 'Зачёркнутый', tag: 's' },
	{ toolName: 'Нижний индекс', tag: 'sub' },
	{ toolName: 'Верхний индекс', tag: 'sup' }
])('RT-26: без выделения $toolName действует на следующие буквы', async ({ toolName, tag }) => {
	await open('абв[]');
	await clickTool(toolName);
	await userEvent.keyboard('г');
	await clickTool(toolName);
	await userEvent.keyboard('д');
	expectHtml(lastValue(onValueChange), `абв<${tag}>г</${tag}>д`);
});

test.each([
	{ toolName: 'Зачёркнутый', before: '<p><s>аб[]</s>вг</p>' },
	{ toolName: 'Нижний индекс', before: '<p><sub>аб[]</sub>вг</p>' },
	{ toolName: 'Верхний индекс', before: '<p><sup>аб[]</sup>вг</p>' }
])('RT-26: кнопка $toolName нажата, когда курсор стоит в таком тексте', async ({ toolName, before }) => {
	await open(before);
	await expect.element(tool(toolName)).toHaveAttribute('aria-pressed', 'true');
});

test('RT-26: индексы исключают друг друга', async () => {
	await open('<p>[аб]</p>');
	await clickTool('Нижний индекс');
	expectHtml(lastValue(onValueChange), '<p><sub>аб</sub></p>');
	await expect.element(tool('Нижний индекс')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(tool('Верхний индекс')).toHaveAttribute('aria-pressed', 'false');
	await clickTool('Верхний индекс');
	expectHtml(lastValue(onValueChange), '<p><sup>аб</sup></p>');
	await expect.element(tool('Нижний индекс')).toHaveAttribute('aria-pressed', 'false');
	await expect.element(tool('Верхний индекс')).toHaveAttribute('aria-pressed', 'true');
	await clickTool('Нижний индекс');
	expectHtml(lastValue(onValueChange), '<p><sub>аб</sub></p>');
});

test.each([
	{ name: 'левому краю', toolName: 'По левому краю', align: 'left' },
	{ name: 'центру', toolName: 'По центру', align: 'center' },
	{ name: 'правому краю', toolName: 'По правому краю', align: 'right' },
	{ name: 'ширине', toolName: 'По ширине', align: 'justify' }
])('RT-27: выравнивание по $name ставит text-align:$align абзацу', async ({ toolName, align }) => {
	await open('<p>а[]б</p>');
	await clickTool(toolName);
	expectHtml(lastValue(onValueChange), `<p style="text-align:${align}">аб</p>`);
});

test('RT-27: повторное нажатие снимает выравнивание абзаца', async () => {
	await open('<p>а[]б</p>');
	await clickTool('По центру');
	expectHtml(lastValue(onValueChange), '<p style="text-align:center">аб</p>');
	await clickTool('По центру');
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
});

test('RT-27: выравнивание меняет все выделенные абзацы и отменяется одним шагом', async () => {
	await open('<p>[аб</p><h2>вг]</h2>');
	await clickTool('По центру');
	expectHtml(
		lastValue(onValueChange),
		'<p style="text-align:center">аб</p><h2 style="text-align:center">вг</h2>'
	);
	await undo();
	expectHtml(lastValue(onValueChange), '<p>аб</p><h2>вг</h2>');
});

test.each([
	{
		name: 'текст без абзаца',
		before: 'а[]б<br>вг',
		after: '<p style="text-align:center">аб<br>вг</p>'
	},
	{
		name: 'пункт списка',
		before: '<ul><li>а[]</li><li>б</li></ul>',
		after: '<ul><li style="text-align:center">а</li><li>б</li></ul>'
	},
	{
		name: 'ячейка таблицы',
		before: '<table><tbody><tr><td>а[]</td><td>б</td></tr></tbody></table>',
		after: '<table><tbody><tr><td style="text-align:center">а</td><td>б</td></tr></tbody></table>'
	}
])('RT-27: выравнивание применяется к $name', async ({ before, after }) => {
	await open(before);
	await clickTool('По центру');
	expectHtml(lastValue(onValueChange), after);
});

test('RT-27: другой край заменяет прежнее выравнивание', async () => {
	await open('<p style="text-align:center">а[]</p>');
	await clickTool('По правому краю');
	expectHtml(lastValue(onValueChange), '<p style="text-align:right">а</p>');
});

test.each([
	{ toolName: 'По левому краю', style: 'float:left' },
	{ toolName: 'По правому краю', style: 'float:right' },
	{ toolName: 'По центру', style: 'display:block;margin-left:auto;margin-right:auto' }
])('RT-27: $toolName выравнивает выделенную картинку и снимается повторно', async ({ toolName, style }) => {
	await open('<p>аб<img src="https://example.test/pic.png" alt="Фото">вг</p>');
	await page.getByRole('img').click();
	await waitFrame();
	await clickTool(toolName);
	expectHtml(
		lastValue(onValueChange),
		`<p>аб<img src="https://example.test/pic.png" alt="Фото" style="${style}">вг</p>`
	);
	await clickTool(toolName);
	expectHtml(
		lastValue(onValueChange),
		'<p>аб<img src="https://example.test/pic.png" alt="Фото">вг</p>'
	);
});

test.each([
	{ toolName: 'По левому краю', align: 'left' },
	{ toolName: 'По центру', align: 'center' },
	{ toolName: 'По правому краю', align: 'right' },
	{ toolName: 'По ширине', align: 'justify' }
])('RT-27: кнопка $toolName нажата, когда курсор стоит в таком тексте', async ({ toolName, align }) => {
	await open(`<p style="text-align:${align}">а[]б</p>`);
	await expect.element(tool(toolName)).toHaveAttribute('aria-pressed', 'true');
});

test('RT-27: кнопки выравнивания не нажаты в абзаце без выравнивания', async () => {
	await open('<p>а[]б</p>');
	await expect.element(tool('По левому краю')).toHaveAttribute('aria-pressed', 'false');
	await expect.element(tool('По центру')).toHaveAttribute('aria-pressed', 'false');
	await expect.element(tool('По правому краю')).toHaveAttribute('aria-pressed', 'false');
	await expect.element(tool('По ширине')).toHaveAttribute('aria-pressed', 'false');
});

test('RT-28: отступ абзаца 30 и 60 пикселей, уменьшение снимает его', async () => {
	await open('<p>а[]</p>');
	await clickTool('Увеличить отступ');
	expectHtml(lastValue(onValueChange), '<p style="margin-left:30px">а</p>');
	await clickTool('Увеличить отступ');
	expectHtml(lastValue(onValueChange), '<p style="margin-left:60px">а</p>');
	await clickTool('Уменьшить отступ');
	expectHtml(lastValue(onValueChange), '<p style="margin-left:30px">а</p>');
	await clickTool('Уменьшить отступ');
	expectHtml(lastValue(onValueChange), '<p>а</p>');
});

test.each([
	{
		name: 'вложить второй пункт списка',
		toolName: 'Увеличить отступ',
		before: '<ul><li>а</li><li>б[]</li></ul>',
		after: '<ul><li>а<ul><li>б</li></ul></li></ul>'
	},
	{
		name: 'сдвинуть весь список от первого пункта',
		toolName: 'Увеличить отступ',
		before: '<ul><li>а[]</li><li>б</li></ul>',
		after: '<ul style="margin-left:30px"><li>а</li><li>б</li></ul>'
	},
	{
		name: 'вложить пункт после вложенного списка',
		toolName: 'Увеличить отступ',
		before: '<ul><li>а<ul><li>б</li></ul></li><li>в[]</li></ul>',
		after: '<ul><li>а<ul><li>б</li><li>в</li></ul></li></ul>'
	},
	{
		name: 'вложить все выделенные пункты списка',
		toolName: 'Увеличить отступ',
		before: '<ul><li>а</li><li>[б</li><li>в]</li></ul>',
		after: '<ul><li>а<ul><li>б</li><li>в</li></ul></li></ul>'
	},
	{
		name: 'поднять вложенный пункт на уровень выше',
		toolName: 'Уменьшить отступ',
		before: '<ul><li>а<ul><li>б[]</li><li>в</li></ul></li></ul>',
		after: '<ul><li>а</li><li>б<ul><li>в</li></ul></li></ul>'
	}
])('RT-28: $name', async ({ toolName, before, after }) => {
	await open(before);
	await clickTool(toolName);
	expectHtml(lastValue(onValueChange), after);
});

test('RT-28: увеличить и уменьшить отступ возвращают пункт на место', async () => {
	await open('<ul><li>а</li><li>б[]</li></ul>');
	await clickTool('Увеличить отступ');
	expectHtml(lastValue(onValueChange), '<ul><li>а<ul><li>б</li></ul></li></ul>');
	await clickTool('Уменьшить отступ');
	expectHtml(lastValue(onValueChange), '<ul><li>а</li><li>б</li></ul>');
});

test.each([
	{ name: 'абзац без отступа', before: '<p>а[]</p>' },
	{ name: 'первый пункт списка', before: '<ul><li>а[]</li><li>б</li></ul>' }
])('RT-28: уменьшить отступ недоступно, когда уменьшать нечего: $name', async ({ before }) => {
	await open(before);
	await expect.element(tool('Уменьшить отступ')).toBeDisabled();
});

test('RT-28: после увеличения отступа уменьшить отступ становится доступно', async () => {
	await open('<p>а[]</p>');
	await expect.element(tool('Уменьшить отступ')).toBeDisabled();
	await clickTool('Увеличить отступ');
	await expect.element(tool('Уменьшить отступ')).toBeEnabled();
});

test('RT-28: отмена отступа возвращает список одним шагом', async () => {
	await open('<ul><li>а</li><li>[б</li><li>в]</li></ul>');
	await clickTool('Увеличить отступ');
	expectHtml(lastValue(onValueChange), '<ul><li>а<ul><li>б</li><li>в</li></ul></li></ul>');
	await undo();
	expectHtml(lastValue(onValueChange), '<ul><li>а</li><li>б</li><li>в</li></ul>');
});

test('RT-29: меню формата открывается и содержит все форматы', async () => {
	await open('<p>а[]б</p>');
	await clickTool('Формат');
	await expect.element(menu()).toBeVisible();
	expect(page.getByRole('menuitem').elements().map((item) => item.textContent.trim())).toEqual([
		'Абзац',
		'Заголовок 1',
		'Заголовок 2',
		'Заголовок 3',
		'Заголовок 4',
		'Заголовок 5',
		'Заголовок 6',
		'Цитата'
	]);
});

test.each([
	{ name: 'заголовок 1', item: 'Заголовок 1', before: '<p>а[]б</p>', after: '<h1>аб</h1>' },
	{ name: 'заголовок 2', item: 'Заголовок 2', before: '<p>а[]б</p>', after: '<h2>аб</h2>' },
	{ name: 'заголовок 3', item: 'Заголовок 3', before: '<p>а[]б</p>', after: '<h3>аб</h3>' },
	{ name: 'заголовок 4', item: 'Заголовок 4', before: '<p>а[]б</p>', after: '<h4>аб</h4>' },
	{ name: 'заголовок 5', item: 'Заголовок 5', before: '<p>а[]б</p>', after: '<h5>аб</h5>' },
	{ name: 'заголовок 6', item: 'Заголовок 6', before: '<p>а[]б</p>', after: '<h6>аб</h6>' },
	{ name: 'абзац из заголовка', item: 'Абзац', before: '<h2>а[]б</h2>', after: '<p>аб</p>' },
	{ name: 'цитата', item: 'Цитата', before: '<p>а[]б</p>', after: '<blockquote>аб</blockquote>' },
	{
		name: 'сохраняются буквы, выравнивание и отступ',
		item: 'Заголовок 1',
		before: '<p style="margin-left:30px;text-align:center">а[]<strong>б</strong></p>',
		after: '<h1 style="margin-left:30px;text-align:center">а<strong>б</strong></h1>'
	},
	{
		name: 'заголовок без абзаца',
		item: 'Заголовок 1',
		before: 'а[]б<br>вг',
		after: '<h1>аб<br>вг</h1>'
	},
	{
		name: 'заголовок всем выделенным абзацам',
		item: 'Заголовок 2',
		before: '<p>[аб</p><p>вг]</p>',
		after: '<h2>аб</h2><h2>вг</h2>'
	},
	{
		name: 'заголовок внутри пункта списка',
		item: 'Заголовок 3',
		before: '<ul><li>а[]</li></ul>',
		after: '<ul><li><h3>а</h3></li></ul>'
	},
	{
		name: 'заголовок внутри ячейки таблицы',
		item: 'Заголовок 2',
		before: '<table><tbody><tr><td>а[]</td></tr></tbody></table>',
		after: '<table><tbody><tr><td><h2>а</h2></td></tr></tbody></table>'
	}
])('RT-29: $name', async ({ item, before, after }) => {
	await open(before);
	await choose('Формат', item);
	expectHtml(lastValue(onValueChange), after);
});

test('RT-29: заголовок в пункте списка становится абзацем внутри пункта', async () => {
	await open('<ul><li>а[]</li></ul>');
	await choose('Формат', 'Заголовок 3');
	expectHtml(lastValue(onValueChange), '<ul><li><h3>а</h3></li></ul>');
	await choose('Формат', 'Абзац');
	expectHtml(lastValue(onValueChange), '<ul><li><p>а</p></li></ul>');
});

test('RT-29: на кнопке Формат написан формат под курсором', async () => {
	await open('<p>а[]б</p>');
	expect(buttonText('Формат')).toBe('Абзац');
	await choose('Формат', 'Заголовок 2');
	expect(buttonText('Формат')).toBe('Заголовок 2');
	await choose('Формат', 'Цитата');
	expect(buttonText('Формат')).toBe('Цитата');
	await choose('Формат', 'Абзац');
	expect(buttonText('Формат')).toBe('Абзац');
});

test('RT-29: смена формата всех абзацев отменяется одним шагом', async () => {
	await open('<p>[аб</p><h2>вг]</h2>');
	await choose('Формат', 'Заголовок 2');
	expectHtml(lastValue(onValueChange), '<h2>аб</h2><h2>вг</h2>');
	await undo();
	expectHtml(lastValue(onValueChange), '<p>аб</p><h2>вг</h2>');
});

test('RT-30: меню шрифта открывается и содержит все шрифты', async () => {
	await open('<p>а[]б</p>');
	await clickTool('Шрифт');
	await expect.element(menu()).toBeVisible();
	expect(page.getByRole('menuitem').elements().map((item) => item.textContent.trim())).toEqual([
		'Как в тексте',
		'Arial',
		'Courier New',
		'Georgia',
		'Tahoma',
		'Times New Roman',
		'Trebuchet MS',
		'Verdana'
	]);
});

test('RT-30: меню размера открывается и содержит все размеры', async () => {
	await open('<p>а[]б</p>');
	await clickTool('Размер');
	await expect.element(menu()).toBeVisible();
	expect(page.getByRole('menuitem').elements().map((item) => item.textContent.trim())).toEqual([
		'Как в тексте',
		'10',
		'12',
		'14',
		'16',
		'18',
		'20',
		'24',
		'28',
		'36'
	]);
});

test('RT-30: Georgia и размер 18 ставятся в один span, Как в тексте снимает оба', async () => {
	await open('<p>а[бв]г</p>');
	await choose('Шрифт', 'Georgia');
	expectHtml(lastValue(onValueChange), '<p>а<span style="font-family:Georgia">бв</span>г</p>');
	expect(buttonText('Шрифт')).toBe('Georgia');
	await choose('Размер', '18');
	expectHtml(
		lastValue(onValueChange),
		'<p>а<span style="font-family:Georgia;font-size:18px">бв</span>г</p>'
	);
	await choose('Шрифт', 'Как в тексте');
	expectHtml(lastValue(onValueChange), '<p>а<span style="font-size:18px">бв</span>г</p>');
	await choose('Размер', 'Как в тексте');
	expectHtml(lastValue(onValueChange), '<p>абвг</p>');
});

test.each([
	{ toolName: 'Шрифт', item: 'Georgia', style: 'font-family:Georgia' },
	{ toolName: 'Размер', item: '20', style: 'font-size:20px' }
])('RT-30: без выделения $toolName действует на следующие буквы', async ({ toolName, item, style }) => {
	await open('<p>аб[]</p>');
	await choose(toolName, item);
	await userEvent.keyboard('в');
	expectHtml(lastValue(onValueChange), `<p>аб<span style="${style}">в</span></p>`);
});

test('RT-30: без значения под курсором кнопки показывают Шрифт, Размер и Абзац', async () => {
	await open('<p>а[]б</p>');
	expect(buttonText('Формат')).toBe('Абзац');
	expect(buttonText('Шрифт')).toBe('Шрифт');
	expect(buttonText('Размер')).toBe('Размер');
});

test('RT-30: чужой размер 13px показан на кнопке и не меняется при правке рядом', async () => {
	await open('<p><span style="font-size:13px">а[]б</span></p>');
	expect(buttonText('Размер')).toBe('13px');
	await userEvent.keyboard('в');
	expectHtml(lastValue(onValueChange), '<p><span style="font-size:13px">авб</span></p>');
	expect(buttonText('Размер')).toBe('13px');
});

test('RT-30: шрифт и размер отменяются одним шагом каждый', async () => {
	await open('<p>а[бв]г</p>');
	await choose('Шрифт', 'Georgia');
	await choose('Размер', '18');
	await undo();
	expectHtml(lastValue(onValueChange), '<p>а<span style="font-family:Georgia">бв</span>г</p>');
	await undo();
	expectHtml(lastValue(onValueChange), '<p>абвг</p>');
});

test('RT-34: Снять ссылку убирает ссылку под курсором, отмена возвращает её одним шагом', async () => {
	await open('<p><a href="https://a.test">а[]б</a> в</p>');
	await expect.element(tool('Снять ссылку')).toBeEnabled();
	await clickTool('Снять ссылку');
	expectHtml(lastValue(onValueChange), '<p>аб в</p>');
	await undo();
	expectHtml(lastValue(onValueChange), '<p><a href="https://a.test">аб</a> в</p>');
});

test('RT-34: Снять ссылку убирает все ссылки в выделенном', async () => {
	await open('<p><a href="https://a.test">[аб</a> <a href="https://b.test">вг]</a> д</p>');
	await clickTool('Снять ссылку');
	expectHtml(lastValue(onValueChange), '<p>аб вг д</p>');
});

test('RT-34: без ссылки кнопка Снять ссылку недоступна', async () => {
	await open('<p>а[]б</p>');
	await expect.element(tool('Снять ссылку')).toBeDisabled();
});

test('RT-35: печать отправляет в отдельный iframe только текст редактора с оформлением', async () => {
	await render(
		<div>
			<p>Внешний текст</p>
			<Editor
				tools='full'
				defaultValue='<p style="text-align:center"><strong>Текст редактора</strong></p>'
				onValueChange={onValueChange}
			/>
		</div>
	);
	const before = editorContent().innerHTML;
	const printed = await printEditor();
	const [frameHtml = ''] = printed;
	const parsed = new DOMParser().parseFromString(frameHtml, 'text/html');

	expect(onValueChange).not.toHaveBeenCalled();
	expect(editorContent().innerHTML).toBe(before);
	expect(document.body.textContent).toContain('Внешний текст');
	expect(parsed.body.textContent).toContain('Текст редактора');
	expect(parsed.body.textContent).not.toContain('Внешний текст');
	expect(parsed.body.textContent).not.toContain('Печать');
	expect(parsed.body.querySelector('strong')?.textContent).toBe('Текст редактора');
	expect(parsed.body.querySelector('p')?.style.textAlign).toBe('center');
});

test('RT-35: печать работает в редакторе только для чтения', async () => {
	await renderEditor({ readOnly: true, defaultValue: '<p><strong>Текст</strong></p>' });
	await expect.element(tool('Печать')).toBeEnabled();
	const printed = await printEditor();
	const [frameHtml = ''] = printed;
	const parsed = new DOMParser().parseFromString(frameHtml, 'text/html');

	expect(parsed.body.textContent).toContain('Текст');
	expect(parsed.body.querySelector('strong')?.textContent).toBe('Текст');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-22: кнопки полного набора это одна остановка Tab с ходом стрелками', async () => {
	await render(
		<>
			<input aria-label='До'/>
			<Editor tools='full' defaultValue='<p>аб</p>' onValueChange={onValueChange}/>
			<input aria-label='После'/>
		</>
	);
	const before = page.getByLabelText('До').element() as HTMLInputElement;
	const after = page.getByLabelText('После').element() as HTMLInputElement;

	before.focus();
	await userEvent.tab();
	expect(page.getByRole('toolbar').element().contains(document.activeElement)).toBe(true);
	expect(document.activeElement?.getAttribute('aria-label')).toBe('Формат');
	await userEvent.keyboard('{ArrowRight}');
	expect(document.activeElement?.getAttribute('aria-label')).toBe('Шрифт');
	await userEvent.keyboard('{ArrowLeft}');
	expect(document.activeElement?.getAttribute('aria-label')).toBe('Формат');
	await userEvent.tab();
	expect(document.activeElement).toBe(editorContent());
	await userEvent.tab();
	expect(document.activeElement).toBe(after);
});

test('RT-35: у листа стили страницы, а рамки и прокрутки поля на нём нет', async () => {
	const capture = capturePrint(true);
	await renderEditor({ height: 100, defaultValue: '<table><tbody><tr><td>а</td></tr></tbody></table>' });
	await clickTool('Печать');
	await expect.poll(() => capture.printed.length).toBe(1);

	const frame = document.querySelector('iframe');
	const sheet = frame?.contentDocument?.body.firstElementChild;
	const cell = sheet?.querySelector('td');

	if (!frame?.contentWindow || !sheet || !cell) {
		throw new Error('Лист не собран');
	}

	const view = frame.contentWindow.getComputedStyle(sheet);
	expect(frame.contentWindow.getComputedStyle(cell).borderTopWidth).toBe('1px');
	expect([view.overflow, view.minBlockSize, view.paddingTop]).toEqual(['visible', '0px', '0px']);
	expect(view.fontFamily).toBe(getComputedStyle(editorContent()).fontFamily);

	// прошлая печать не сообщила о конце: новая убирает её лист
	await clickTool('Печать');
	expect(document.querySelectorAll('iframe')).toHaveLength(1);
	document.querySelector('iframe')?.remove();
	capture.restore();
});

test('RT-35: печать недоступна в закрытом поле и пока показан HTML', async () => {
	const { rerender } = await renderEditor({ disabled: true });
	await expect.element(tool('Печать')).toBeDisabled();
	await rerender(<Editor tools='full'/>);
	await expect.element(tool('Печать')).toBeEnabled();
	await clickTool('HTML');
	await expect.element(tool('Печать')).toBeDisabled();
});

test('RT-34: пока курсора в тексте нет, уменьшать и снимать нечего', async () => {
	await renderEditor({ defaultValue: '<p style="margin-left:30px"><a href="#1">а</a></p>' });
	await expect.element(tool('Уменьшить отступ')).toBeDisabled();
	await expect.element(tool('Снять ссылку')).toBeDisabled();
	editorContent().focus();
	window.getSelection()?.collapse(editorContent().querySelector('a')?.firstChild ?? null, 1);
	await expect.element(tool('Уменьшить отступ')).toBeEnabled();
	await expect.element(tool('Снять ссылку')).toBeEnabled();
});

test('RT-30: меню открыто, выделение ушло вместе с фокусом: кнопки остаются, выбор попадает на прежнее место', async () => {
	await open('<p>а[бв]г</p>');
	await clickTool('Шрифт');
	window.getSelection()?.removeAllRanges();
	await waitFrame(2);
	await page.getByRole('menuitem', { name: 'Georgia', exact: true }).click();
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<p>а<span style="font-family:Georgia">бв</span>г</p>');
	await expect.element(tool('Шрифт')).toHaveTextContent('Georgia');
});

test('RT-23: список, открытый пальцем, не забирает фокус из текста', async () => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	const onBlur = watchBlur();
	touch(tool('Шрифт').element());
	await expect.element(page.getByRole('menu')).toBeVisible();
	touch(page.getByRole('menuitem', { name: 'Georgia', exact: true }).element());
	await waitFrame(2);
	expect(onBlur).not.toHaveBeenCalled();
	expect(page.getByRole('menu').query()).toBeNull();
	expectHtml(lastValue(onValueChange), '<p><span style="font-family:Georgia">аб</span></p>');
});

describe('вид цитаты', () => {
	const show = async (html: string): Promise<HTMLElement[]> => {
		await render(<Editor tools='full' defaultValue={html}/>);

		return [...editorContent().querySelectorAll('blockquote')];
	};

	const box = (element: Element | null | undefined): DOMRect => element?.getBoundingClientRect() ?? new DOMRect();

	test('RT-29: цитата отмечена полоской слева и приглушённым текстом', async () => {
		const [quote] = await show('<p>а</p><blockquote>б</blockquote>');
		const view = getComputedStyle(quote as HTMLElement);

		expect(view.borderLeftStyle).toBe('solid');
		expect(Number.parseFloat(view.borderLeftWidth)).toBeGreaterThan(1);
		expect(Number.parseFloat(view.paddingLeft)).toBeGreaterThan(0);
		expect(view.color).not.toBe(getComputedStyle(editorContent()).color);
	});

	test('RT-29: соседние цитаты стоят под одной полоской', async () => {
		const [first, second] = await show('<blockquote>а</blockquote><blockquote>б</blockquote>');

		expect(box(second).top).toBe(box(first).bottom);
		// между абзацами остаётся обычный просвет
		expect(Number.parseFloat(getComputedStyle(first as HTMLElement).paddingBottom)).toBeGreaterThan(0);
	});

	test('RT-29: полоска кончается вместе с последним абзацем цитаты', async () => {
		const [quote] = await show('<blockquote><p>а</p><p>б</p></blockquote>');

		expect(box(quote).bottom).toBe(box(quote?.lastElementChild).bottom);
	});

	test('RT-29: просвет между соседними цитатами один, даже если внутри абзац', async () => {
		const [first] = await show('<blockquote><p>а</p></blockquote><blockquote>б</blockquote>');
		const { fontSize } = getComputedStyle(first as HTMLElement);

		expect(box(first).bottom - box(first?.lastElementChild).bottom).toBeCloseTo(Number.parseFloat(fontSize), 1);
	});

	test('RT-29: цитата не прижата к таблице над ней, а в начале текста стоит без просвета', async () => {
		const [first, second] = await show(
			'<blockquote>а</blockquote><table><tbody><tr><td>б</td></tr></tbody></table><blockquote>в</blockquote>'
		);

		expect(box(second).top).toBeGreaterThan(box(editorContent().querySelector('table')).bottom);
		expect(getComputedStyle(first as HTMLElement).marginTop).toBe('0px');
	});
});
