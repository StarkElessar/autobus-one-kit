import '#styles/tokens.css';

import { type ComponentProps, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { Form, FormField, useForm } from '#components/form';
import { KitProvider } from '#components/kit-provider';
import { applyTheme } from '#storybook/themes';

import {
	dispatchKeyDown,
	editorContent,
	expectHtml,
	lastValue,
	pasteHtml,
	screenEnter,
	selectAll,
	selectByBrackets,
	selectContents,
	selectText,
	waitFrame
} from './editor-test-utils';
import { Editor } from './index';

const onValueChange = vi.fn<(value: string) => void>();

const content = () => editorContent();
const tool = (name: string) => page.getByRole('button', { name, exact: true });
const option = (name: string) => page.getByRole('option', { name, exact: true });
const linkDialog = () => page.getByRole('dialog', { name: 'Ссылка', exact: true });
const imageDialog = () => page.getByRole('dialog', { name: 'Картинка', exact: true });
const field = (name: string) => page.getByLabelText(name);
const isInvalid = (element: Element) => element.getAttribute('aria-invalid') === 'true'
	|| element.closest('[data-invalid]') !== null;

const editor = (props: Partial<ComponentProps<typeof Editor>> = {}) => (
	<Editor onValueChange={onValueChange} {...props}/>
);

const renderEditor = async (props: Partial<ComponentProps<typeof Editor>> = {}) => render(editor(props));

const clickTool = async (name: string) => {
	await tool(name).click();
};

const chooseColor = async (toolName: string, color: string) => {
	await clickTool(toolName);
	await option(color).click();
	await waitFrame();
};

const clearColor = async (toolName: string) => {
	await clickTool(toolName);
	await page.getByRole('button', { name: 'Очистить цвет', exact: true }).click();
	await waitFrame();
};

const viewport = async () => {
	applyTheme('classic');
	await page.viewport(1000, 800);
};

beforeEach(async () => {
	vi.clearAllMocks();
	await viewport();
});

test('RT-1: кнопки по умолчанию стоят над текстом в нужном порядке', async () => {
	const names = [
		'Жирный',
		'Курсив',
		'Подчёркнутый',
		'Нумерованный список',
		'Маркированный список',
		'Цвет фона',
		'Цвет текста',
		'Очистить формат',
		'Ссылка',
		'Картинка',
		'HTML',
		'Markdown'
	];

	await renderEditor({ defaultValue: '<p>текст</p>' });
	const toolbar = page.getByRole('toolbar');

	await expect.element(toolbar).toBeVisible();
	const buttons = names.map((name) => tool(name).element());

	expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(names);
	expect(buttons.map((button) => button.getAttribute('title'))).toEqual(names);
	expect(toolbar.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(content().getBoundingClientRect().top + 1);
});

test('RT-1: tools задаёт набор и порядок, среди кнопок бывает элемент страницы', async () => {
	const tools = [
		'italic',
		<span key='own' data-own>Своё</span>,
		'bold'
	] as const;

	await renderEditor({ defaultValue: 'текст', tools });
	const labels = Array.from(page.getByRole('toolbar').element().querySelectorAll('button'))
		.map((button) => button.getAttribute('aria-label'));

	expect(labels).toEqual(['Курсив', 'Жирный']);
	const own = document.querySelector<HTMLElement>('[data-own]');
	const italic = tool('Курсив').element();
	const bold = tool('Жирный').element();

	if (!own) {
		throw new Error('Свой элемент не найден');
	}

	expect(italic.compareDocumentPosition(own) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	expect(own.compareDocumentPosition(bold) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('RT-2: значение страницы не меняется и не отдаётся наружу до правки', async () => {
	await renderEditor({ value: '<p><b>аб</b> <i>вг</i></p>' });

	expectHtml(content().innerHTML, '<p><b>аб</b> <i>вг</i></p>');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-2: null это пустой текст', async () => {
	await renderEditor({ value: null });

	expect(content().textContent).toBe('');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-2: правка отдаёт весь HTML на каждое изменение', async () => {
	await renderEditor({ defaultValue: '<p><b>аб[]</b></p>' });
	await selectByBrackets();
	await userEvent.keyboard('в');

	expectHtml(lastValue(onValueChange), '<p><b>абв</b></p>');
	await userEvent.keyboard('г');
	expectHtml(lastValue(onValueChange), '<p><b>абвг</b></p>');
	expect(onValueChange).toHaveBeenCalledTimes(2);
});

test('RT-2: значение страницы заменяет текст и очищает историю отмены', async () => {
	const screen = await renderEditor({ value: '<p>аб[]</p>' });

	await selectByBrackets();
	await userEvent.keyboard('в');
	expectHtml(lastValue(onValueChange), '<p>абв</p>');
	await screen.rerender(editor({ value: '<p>яг</p>' }));
	await expect.poll(() => content().textContent).toBe('яг');
	expect(onValueChange).toHaveBeenCalledTimes(1);
	content().focus();
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expect(content().textContent).toBe('яг');
	expect(onValueChange).toHaveBeenCalledTimes(1);
});

test.each([
	{ name: 'пустой абзац после удаления', before: '<p>аб</p>', typed: '{Backspace}', after: '' },
	{ name: 'пробелы', before: '<p>аб</p>', typed: '   ', after: '' },
	{ name: 'пустой список', before: '<ul><li>аб</li></ul>', typed: '{Backspace}', after: '' }
])('RT-3: $name отдаёт наружу пустую строку', async ({ before, typed, after }) => {
	await renderEditor({ defaultValue: before });
	await selectAll();
	await userEvent.keyboard(typed);
	expect(lastValue(onValueChange)).toBe(after);
});

test('RT-3: пустой абзац после набора и удаления не уходит наружу', async () => {
	await renderEditor({ defaultValue: '<p><br></p>' });
	content().focus();
	await userEvent.keyboard('а{Backspace}');
	expect(lastValue(onValueChange)).toBe('');
});

test('RT-3: служебные символы не попадают, строка между абзацами остаётся', async () => {
	await renderEditor({ defaultValue: '<p>аб\uFEFF[]</p><p><br></p><p>вг</p>' });
	await selectByBrackets();
	await userEvent.keyboard('я');
	const value = lastValue(onValueChange);

	expect(value).not.toContain('\uFEFF');
	expectHtml(value, '<p>абя</p><p><br></p><p>вг</p>');
});

test('RT-3: br в конце строки, нужный только курсору, наружу не попадает', async () => {
	await renderEditor({ defaultValue: '<p>аб[]</p>' });
	await selectByBrackets();
	await userEvent.keyboard('{Enter}в');
	expectHtml(lastValue(onValueChange), '<p>аб<br>в</p>');
});

const enterCases = [
	{
		name: 'Enter после курсора в абзаце',
		before: '<p>аб[]</p>',
		after: '<p>аб<br>я</p>',
		key: 'Enter'
	},
	{
		name: 'Enter заменяет выделение',
		before: 'а[б]в',
		after: 'а<br>яв',
		key: 'Enter'
	},
	{
		name: 'Enter в пункте списка',
		before: '<ul><li>аб[]</li></ul>',
		after: '<ul><li>аб</li><li>я</li></ul>',
		key: 'Enter'
	},
	{
		name: 'Enter в середине пункта',
		before: '<ol><li>аб[]вг</li></ol>',
		after: '<ol><li>аб</li><li>явг</li></ol>',
		key: 'Enter'
	},
	{
		name: 'Enter в пункте с абзацем',
		before: '<ul><li><p>аб[]</p></li></ul>',
		after: '<ul><li><p>аб</p></li><li><p>я</p></li></ul>',
		key: 'Enter'
	},
	{
		name: 'Enter заменяет выделение в двух пунктах',
		before: '<ul><li>а[б</li><li>в]г</li></ul>',
		after: '<ul><li>а</li><li>яг</li></ul>',
		key: 'Enter'
	},
	{
		name: 'Enter в ячейке внутри пункта',
		before: '<ul><li><table><tbody><tr><td>аб[]</td></tr></tbody></table></li></ul>',
		after: '<ul><li><table><tbody><tr><td>аб<br>я</td></tr></tbody></table></li></ul>',
		key: 'Enter'
	},
	{
		name: 'Enter в списке внутри ячейки',
		before: '<table><tbody><tr><td><ul><li>аб[]</li></ul></td></tr></tbody></table>',
		after: '<table><tbody><tr><td><ul><li>аб</li><li>я</li></ul></td></tr></tbody></table>',
		key: 'Enter'
	},
	{
		name: 'Shift+Enter в абзаце',
		before: '<p>аб[]вг</p>',
		after: '<p>аб</p><p>явг</p>',
		key: 'Shift+Enter'
	},
	{
		name: 'Shift+Enter без абзаца',
		before: 'а[]б',
		after: '<p>а</p><p>яб</p>',
		key: 'Shift+Enter'
	},
	{
		name: 'Shift+Enter среди переносов',
		before: 'аб<br>в[]г<br>де',
		after: '<p>аб<br>в</p><p>яг<br>де</p>',
		key: 'Shift+Enter'
	},
	{
		name: 'Shift+Enter в заголовке',
		before: '<h2>аб[]</h2>',
		after: '<h2>аб</h2><p>я</p>',
		key: 'Shift+Enter'
	},
	{
		name: 'Shift+Enter в пункте списка',
		before: '<ul><li>аб[]</li></ul>',
		after: '<ul><li>аб<br>я</li></ul>',
		key: 'Shift+Enter'
	},
	{
		name: 'Enter в последнем пустом пункте',
		before: '<ul><li>аб</li><li>[]</li></ul>',
		after: '<ul><li>аб</li></ul><p>я</p>',
		key: 'Enter'
	},
	{
		name: 'Enter в пустом пункте в середине',
		before: '<ul><li>а</li><li>[]</li><li>в</li></ul>',
		after: '<ul><li>а</li></ul><p>я</p><ul><li>в</li></ul>',
		key: 'Enter'
	},
	{
		name: 'Shift+Enter сохраняет жирный',
		before: '<p><strong>аб[]</strong></p>',
		after: '<p><strong>аб</strong></p><p><strong>я</strong></p>',
		key: 'Shift+Enter'
	},
	{
		name: 'Shift+Enter не продолжает ссылку',
		before: '<p><a href="/x">аб[]</a></p>',
		after: '<p><a href="/x">аб</a></p><p>я</p>',
		key: 'Shift+Enter'
	},
	{
		name: 'Shift+Enter в div',
		before: '<div>аб[]вг</div>',
		after: '<div>аб</div><div>явг</div>',
		key: 'Shift+Enter'
	},
	{
		name: 'Shift+Enter не повторяет id',
		before: '<div id="бл">аб[]вг</div>',
		after: '<div id="бл">аб</div><div>явг</div>',
		key: 'Shift+Enter'
	}
] as const;

test.each(enterCases)('RT-5: $name', async ({ before, after, key }) => {
	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	await userEvent.keyboard(key === 'Enter' ? '{Enter}' : '{Shift>}{Enter}{/Shift}');
	await userEvent.keyboard('я');
	expectHtml(lastValue(onValueChange), after);
});

test('RT-5: Enter экранной клавиатуры с shiftKey ставит перенос строки', async () => {
	await renderEditor({ defaultValue: '<p>аб[]</p>' });
	await selectByBrackets();
	screenEnter(content());
	await userEvent.keyboard('я');
	expectHtml(lastValue(onValueChange), '<p>аб<br>я</p>');
});

test('RT-5: Enter экранной клавиатуры в списке начинает новый пункт', async () => {
	await renderEditor({ defaultValue: '<ul><li>аб[]</li></ul>' });
	await selectByBrackets();
	screenEnter(content());
	await userEvent.keyboard('я');
	expectHtml(lastValue(onValueChange), '<ul><li>аб</li><li>я</li></ul>');
});

test('RT-5: Enter дважды в конце списка выходит из него', async () => {
	await renderEditor({ defaultValue: '<ul><li>аб[]</li></ul>' });
	await selectByBrackets();
	await userEvent.keyboard('{Enter}{Enter}я');
	expectHtml(lastValue(onValueChange), '<ul><li>аб</li></ul><p>я</p>');
});

const boldCases = [
	{
		name: 'простое выделение',
		before: '<p>а[бв]г</p>',
		after: '<p>а<strong>бв</strong>г</p>'
	},
	{
		name: 'снятие внутри strong',
		before: '<p><strong>а[бв]г</strong></p>',
		after: '<p><strong>а</strong>бв<strong>г</strong></p>'
	},
	{
		name: 'старый тег b',
		before: '<p><b>а[бв]г</b></p>',
		after: '<p><b>а</b>бв<b>г</b></p>'
	},
	{
		name: 'часть уже жирная',
		before: '<p>а[б<strong>в]г</strong></p>',
		after: '<p>а<strong>бвг</strong></p>'
	},
	{
		name: 'через два абзаца',
		before: '<p>а[б</p><p>в]г</p>',
		after: '<p>а<strong>б</strong></p><p><strong>в</strong>г</p>'
	},
	{
		name: 'жирность стилем',
		before: '<p><span style="font-weight:700;color:red">[аб]</span></p>',
		after: '<p><span style="color:red">аб</span></p>'
	},
	{
		name: 'без абзаца',
		before: '[аб]<br>вг',
		after: '<strong>аб</strong><br>вг'
	},
	{
		name: 'снятие всего strong',
		before: '<p><strong>[аб]</strong>вг</p>',
		after: '<p>абвг</p>'
	},
	{
		name: 'пустой span не остаётся',
		before: '<p><span style="font-weight:700">[аб]</span></p>',
		after: '<p>аб</p>'
	}
] as const;

const italicCases = [
	{
		name: 'простое выделение',
		before: '<p>а[бв]г</p>',
		after: '<p>а<em>бв</em>г</p>'
	},
	{
		name: 'снятие внутри em',
		before: '<p><em>а[бв]г</em></p>',
		after: '<p><em>а</em>бв<em>г</em></p>'
	},
	{
		name: 'старый тег i',
		before: '<p><i>а[бв]г</i></p>',
		after: '<p><i>а</i>бв<i>г</i></p>'
	},
	{
		name: 'часть уже курсивом',
		before: '<p>а[б<em>в]г</em></p>',
		after: '<p>а<em>бвг</em></p>'
	},
	{
		name: 'через два абзаца',
		before: '<p>а[б</p><p>в]г</p>',
		after: '<p>а<em>б</em></p><p><em>в</em>г</p>'
	},
	{
		name: 'курсив стилем',
		before: '<p><span style="font-style:italic;color:red">[аб]</span></p>',
		after: '<p><span style="color:red">аб</span></p>'
	},
	{
		name: 'без абзаца',
		before: '[аб]<br>вг',
		after: '<em>аб</em><br>вг'
	},
	{
		name: 'снятие всего em',
		before: '<p><em>[аб]</em>вг</p>',
		after: '<p>абвг</p>'
	},
	{
		name: 'пустой span не остаётся',
		before: '<p><span style="font-style:italic">[аб]</span></p>',
		after: '<p>аб</p>'
	}
] as const;

const underlineCases = [
	{
		name: 'простое выделение',
		before: '<p>а[бв]г</p>',
		after: '<p>а<u>бв</u>г</p>'
	},
	{
		name: 'снятие внутри u',
		before: '<p><u>а[бв]г</u></p>',
		after: '<p><u>а</u>бв<u>г</u></p>'
	},
	{
		name: 'часть уже подчёркнута',
		before: '<p>а[б<u>в]г</u></p>',
		after: '<p>а<u>бвг</u></p>'
	},
	{
		name: 'через два абзаца',
		before: '<p>а[б</p><p>в]г</p>',
		after: '<p>а<u>б</u></p><p><u>в</u>г</p>'
	},
	{
		name: 'подчёркивание стилем',
		before: '<p><span style="text-decoration:underline;color:red">[аб]</span></p>',
		after: '<p><span style="color:red">аб</span></p>'
	},
	{
		name: 'без абзаца',
		before: '[аб]<br>вг',
		after: '<u>аб</u><br>вг'
	},
	{
		name: 'снятие всего u',
		before: '<p><u>[аб]</u>вг</p>',
		after: '<p>абвг</p>'
	},
	{
		name: 'пустой span не остаётся',
		before: '<p><span style="text-decoration:underline">[аб]</span></p>',
		after: '<p>аб</p>'
	}
] as const;

test.each(boldCases)('RT-6: жирный: $name', async ({ before, after }) => {
	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	await clickTool('Жирный');
	expectHtml(lastValue(onValueChange), after);
});

test.each(italicCases)('RT-6: курсив: $name', async ({ before, after }) => {
	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	await clickTool('Курсив');
	expectHtml(lastValue(onValueChange), after);
});

test.each(underlineCases)('RT-6: подчёркнутый: $name', async ({ before, after }) => {
	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	await clickTool('Подчёркнутый');
	expectHtml(lastValue(onValueChange), after);
});

test.each([
	{ toolName: 'Жирный', tag: 'strong' },
	{ toolName: 'Курсив', tag: 'em' },
	{ toolName: 'Подчёркнутый', tag: 'u' }
])('RT-6: без выделения $toolName действует на следующие буквы', async ({ toolName, tag }) => {
	await renderEditor({ defaultValue: 'абв[]' });
	await selectByBrackets();
	await clickTool(toolName);
	await userEvent.keyboard('г');
	await clickTool(toolName);
	await userEvent.keyboard('д');
	expectHtml(lastValue(onValueChange), `абв<${tag}>г</${tag}>д`);
});

test('RT-6: курсив после жирного ставится внутрь strong', async () => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	await clickTool('Жирный');
	await clickTool('Курсив');
	expectHtml(lastValue(onValueChange), '<p><strong><em>аб</em></strong></p>');
});

test.each([
	{ key: 'b', code: 'KeyB', cyr: 'и', toolName: 'Жирный', tag: 'strong' },
	{ key: 'i', code: 'KeyI', cyr: 'ш', toolName: 'Курсив', tag: 'em' },
	{ key: 'u', code: 'KeyU', cyr: 'г', toolName: 'Подчёркнутый', tag: 'u' }
])('RT-6: Ctrl+$key, Cmd+$key и русская раскладка переключают $toolName', async ({ key, code, cyr, tag }) => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	await userEvent.keyboard(`{Control>}${key}{/Control}`);
	expectHtml(lastValue(onValueChange), `<p><${tag}>аб</${tag}></p>`);
	await userEvent.keyboard(`{Meta>}${key}{/Meta}`);
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
	dispatchKeyDown(content(), { key: cyr, code, ctrlKey: true });
	await waitFrame();
	expectHtml(lastValue(onValueChange), `<p><${tag}>аб</${tag}></p>`);
});

test.each([
	{ name: 'Жирный', before: '<p><strong>аб[]</strong>вг</p>' },
	{ name: 'Курсив', before: '<p><em>аб[]</em>вг</p>' },
	{ name: 'Подчёркнутый', before: '<p><u>аб[]</u>вг</p>' }
])('RT-6: кнопка $name нажата, когда курсор стоит в таком тексте', async ({ name, before }) => {
	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	await expect.element(tool(name)).toHaveAttribute('aria-pressed', 'true');
});

test('RT-6: кнопка не нажата, когда курсор вне оформленного текста', async () => {
	await renderEditor({ defaultValue: '<p><strong>аб</strong>[]вг</p>' });
	await selectByBrackets();
	await expect.element(tool('Жирный')).toHaveAttribute('aria-pressed', 'false');
});

const listCases = [
	{
		name: 'абзацы в маркированный список',
		toolName: 'Маркированный список',
		before: '<p>[аб</p><p>вг]</p>',
		after: '<ul><li>аб</li><li>вг</li></ul>'
	},
	{
		name: 'строки без абзацев в маркированный список',
		toolName: 'Маркированный список',
		before: '[аб<br>вг<br>де]',
		after: '<ul><li>аб</li><li>вг</li><li>де</li></ul>'
	},
	{
		name: 'строка внутри текста',
		toolName: 'Маркированный список',
		before: 'аб<br>в[]г<br>де',
		after: 'аб<ul><li>вг</li></ul>де'
	},
	{
		name: 'строка внутри абзаца',
		toolName: 'Маркированный список',
		before: '<p>аб<br>в[]г</p>',
		after: '<p>аб</p><ul><li>вг</li></ul>'
	},
	{
		name: 'смена вида списка на нумерованный',
		toolName: 'Нумерованный список',
		before: '<ul><li>[аб</li><li>вг]</li></ul>',
		after: '<ol><li>аб</li><li>вг</li></ol>'
	},
	{
		name: 'та же кнопка превращает пункты в абзацы',
		toolName: 'Маркированный список',
		before: '<ul><li>[аб</li><li>вг]</li></ul>',
		after: '<p>аб</p><p>вг</p>'
	},
	{
		name: 'пункт в середине выходит из списка',
		toolName: 'Маркированный список',
		before: '<ul><li>а</li><li>[]б</li><li>в</li></ul>',
		after: '<ul><li>а</li></ul><p>б</p><ul><li>в</li></ul>'
	},
	{
		name: 'соседний список сливается',
		toolName: 'Маркированный список',
		before: '<ul><li>а</li></ul><p>[]б</p>',
		after: '<ul><li>а</li><li>б</li></ul>'
	},
	{
		name: 'вложенный пункт выходит из списка',
		toolName: 'Маркированный список',
		before: '<ul><li>а<ul><li>[]б</li></ul></li></ul>',
		after: '<ul><li>а</li></ul><p>б</p>'
	},
	{
		name: 'ячейка таблицы становится списком',
		toolName: 'Маркированный список',
		before: '<table><tbody><tr><td>[]аб</td></tr></tbody></table>',
		after: '<table><tbody><tr><td><ul><li>аб</li></ul></td></tr></tbody></table>'
	}
] as const;

test.each(listCases)('RT-7: $name', async ({ toolName, before, after }) => {
	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	await clickTool(toolName);
	expectHtml(lastValue(onValueChange), after);
});

test('RT-7: пустой редактор становится пустым списком, наружу уходит пустая строка', async () => {
	await renderEditor();
	await clickTool('Маркированный список');
	await waitFrame();
	expect(content().querySelectorAll('ul > li > br:only-child')).toHaveLength(1);
	expect(onValueChange.mock.calls.every(([value]) => value === '')).toBe(true);
});

test('RT-7: смена вида списка меняет весь список, даже если курсор в одном пункте', async () => {
	await renderEditor({ defaultValue: '<ul><li>[]аб</li><li>вг</li></ul>' });
	await selectByBrackets();
	await clickTool('Нумерованный список');
	expectHtml(lastValue(onValueChange), '<ol><li>аб</li><li>вг</li></ol>');
});

test('RT-7: кнопки списков показывают вид списка под курсором', async () => {
	await renderEditor({ defaultValue: '<ul><li>аб[]</li></ul>' });
	await selectByBrackets();
	await expect.element(tool('Маркированный список')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(tool('Нумерованный список')).toHaveAttribute('aria-pressed', 'false');
});

test('RT-8: цвет текста оборачивает выделение и закрывает палитру', async () => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	await clickTool('Цвет текста');
	await expect.element(option('#ed1c24')).toBeVisible();
	const buttonRect = tool('Цвет текста').element().getBoundingClientRect();
	const paletteRect = page.getByRole('listbox').element().getBoundingClientRect();

	expect(paletteRect.top).toBeGreaterThanOrEqual(buttonRect.bottom - 1);
	await option('#ed1c24').click();
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p><span style="color:#ed1c24">аб</span></p>');
	await expect.element(option('#ed1c24')).not.toBeInTheDocument();
});

test('RT-8: цвет фона ставит второе свойство в тот же span', async () => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	await chooseColor('Цвет текста', '#ed1c24');
	await chooseColor('Цвет фона', '#000000');
	expectHtml(lastValue(onValueChange), '<p><span style="background-color:#000000;color:#ed1c24">аб</span></p>');
});

test.each([
	{ toolName: 'Цвет текста', property: 'color' },
	{ toolName: 'Цвет фона', property: 'background-color' }
])('RT-8: новый цвет заменяет прежний для $property', async ({ toolName, property }) => {
	await renderEditor({ defaultValue: `<p><span style="${property}:#000000">[аб]</span></p>` });
	await selectByBrackets();
	await chooseColor(toolName, '#ed1c24');
	expectHtml(lastValue(onValueChange), `<p><span style="${property}:#ed1c24">аб</span></p>`);
});

test('RT-8: Очистить цвет снимает свойство, пустой span пропадает', async () => {
	await renderEditor({ defaultValue: '<p><span style="color:#ed1c24">[аб]</span></p>' });
	await selectByBrackets();
	await clearColor('Цвет текста');
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
});

test('RT-8: Очистить цвет убирает только своё свойство', async () => {
	await renderEditor({ defaultValue: '<p><span style="color:#ed1c24;background-color:#000000">[аб]</span></p>' });
	await selectByBrackets();
	await clearColor('Цвет текста');
	expectHtml(lastValue(onValueChange), '<p><span style="background-color:#000000">аб</span></p>');
	await clearColor('Цвет фона');
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
});

test('RT-8: следующая команда действует на новое выделение', async () => {
	await renderEditor({ defaultValue: '<p>[аб]вг</p>' });
	await selectByBrackets();
	await chooseColor('Цвет текста', '#ed1c24');
	await selectText(content(), 'вг');
	await clickTool('Жирный');
	expectHtml(lastValue(onValueChange), '<p><span style="color:#ed1c24">аб</span><strong>вг</strong></p>');
});

test('RT-9: очистка формата убирает оформление и делает из списка абзацы', async () => {
	const before = '<h2 class="a" style="color:red">Заг</h2>'
		+ '<ul><li><b>один</b></li></ul>'
		+ '<p style="text-align:center"><a href="/x">сс</a><sup>2</sup><img src="x.png"></p>';

	await renderEditor({ defaultValue: before });
	await selectAll();
	await clickTool('Очистить формат');
	expectHtml(
		lastValue(onValueChange),
		'<h2>Заг</h2><p>один</p><p><a href="/x">сс</a>2<img src="x.png"></p>'
	);
});

test('RT-9: у td, tr и table тоже уходят style и class', async () => {
	const before = '<table class="t" style="color:red"><tbody><tr class="r" style="background-color:blue">'
		+ '<td class="d" style="font-weight:700">[аб]</td></tr></tbody></table>';

	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	await clickTool('Очистить формат');
	expectHtml(lastValue(onValueChange), '<table><tbody><tr><td>аб</td></tr></tbody></table>');
});

test('RT-9: без выделения очищается абзац, в котором стоит курсор', async () => {
	await renderEditor({ defaultValue: '<p><b>аб[]</b></p><p><b>вг</b></p>' });
	await selectByBrackets();
	await clickTool('Очистить формат');
	expectHtml(lastValue(onValueChange), '<p>аб</p><p><b>вг</b></p>');
});

test('RT-10: окно ссылки заполняет данные новой ссылки в новой вкладке', async () => {
	const onSubmit = vi.fn();

	await render(
		<form
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			{editor({ defaultValue: '<p>а[бв]г</p>' })}
		</form>
	);
	await selectByBrackets();
	await clickTool('Ссылка');
	await expect.element(linkDialog()).toBeVisible();
	expect((field('Адрес').element() as HTMLInputElement).value).toBe('');
	expect((field('Текст').element() as HTMLInputElement).value).toBe('бв');
	const checkbox = page
		.getByRole('checkbox', { name: 'Открывать в новой вкладке', exact: true })
		.element() as HTMLInputElement;

	expect(checkbox.checked).toBe(true);
	await field('Адрес').fill('site.ru');
	await field('Подсказка').fill('Подсказка');
	await field('Текст').fill('ссылка');
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	await expect.poll(() => linkDialog().query()).toBeNull();
	expectHtml(lastValue(onValueChange), '<p>а<a href="https://site.ru" title="Подсказка" target="_blank">ссылка</a>г</p>');
	expect(onSubmit).not.toHaveBeenCalled();
});

test('RT-10: Отмена закрывает окно ссылки без изменений', async () => {
	await renderEditor({ defaultValue: '<p>а[бв]г</p>' });
	await selectByBrackets();
	await clickTool('Ссылка');
	await field('Адрес').fill('site.ru');
	await page.getByRole('button', { name: 'Отмена', exact: true }).click();
	await expect.element(linkDialog()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-10: поле Текст есть для простого текста и нет для вложенной разметки', async () => {
	await renderEditor({ defaultValue: '<p>[аб <strong>вг</strong>]</p>' });
	await selectByBrackets();
	await clickTool('Ссылка');
	await expect.element(linkDialog()).toBeVisible();
	expect(page.getByLabelText('Текст').query()).toBeNull();
});

test('RT-10: поле Текст нет при выделении с картинкой', async () => {
	await renderEditor({ defaultValue: '<p>аб<img src="x.png">вг</p>' });
	const paragraph = content().querySelector('p');

	if (!paragraph) {
		throw new Error('Абзац не найден');
	}

	await selectContents(paragraph);
	await clickTool('Ссылка');
	await expect.element(linkDialog()).toBeVisible();
	expect(page.getByLabelText('Текст').query()).toBeNull();
});

test('RT-10: поле Текст есть, когда ничего не выделено', async () => {
	await renderEditor({ defaultValue: '<p>аб[]</p>' });
	await selectByBrackets();
	await clickTool('Ссылка');
	await expect.element(linkDialog()).toBeVisible();
	await expect.element(field('Текст')).toBeVisible();
});

test('RT-10: для ссылки под курсором окно открывается с её данными', async () => {
	await renderEditor({ defaultValue: '<p><a href="https://site.ru" title="Старая" target="_blank">аб[]вг</a></p>' });
	await selectByBrackets();
	await clickTool('Ссылка');
	await expect.element(linkDialog()).toBeVisible();
	expect((field('Адрес').element() as HTMLInputElement).value).toBe('https://site.ru');
	expect((field('Текст').element() as HTMLInputElement).value).toBe('абвг');
	expect((field('Подсказка').element() as HTMLInputElement).value).toBe('Старая');
	const checkbox = page
		.getByRole('checkbox', { name: 'Открывать в новой вкладке', exact: true })
		.element() as HTMLInputElement;

	expect(checkbox.checked).toBe(true);
});

test('RT-10: стёртый адрес убирает ссылку, текст остаётся', async () => {
	await renderEditor({ defaultValue: '<p><a href="https://site.ru" title="Т">[аб]</a></p>' });
	await selectByBrackets();
	await clickTool('Ссылка');
	await field('Адрес').fill('');
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
});

test('RT-10: снятый флажок новой вкладки не ставит target', async () => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	await clickTool('Ссылка');
	await field('Адрес').fill('https://site.ru');
	await page.getByRole('checkbox', { name: 'Открывать в новой вкладке', exact: true }).click();
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	expectHtml(lastValue(onValueChange), '<p><a href="https://site.ru">аб</a></p>');
});

test.each([
	{ address: 'site.ru', href: 'https://site.ru' },
	{ address: 'user@example.com', href: 'mailto:user@example.com' }
])('RT-10: адрес $address становится $href', async ({ address, href }) => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	await clickTool('Ссылка');
	await field('Адрес').fill(address);
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	expectHtml(lastValue(onValueChange), `<p><a href="${href}" target="_blank">аб</a></p>`);
});

test('RT-10: опасный адрес не принимается, ошибка у поля Адрес', async () => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	await clickTool('Ссылка');
	const address = field('Адрес');

	await address.fill('javascript:window.__editorTrap(\'link\')');
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	await expect.element(linkDialog()).toBeVisible();
	expect(isInvalid(address.element())).toBe(true);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-10: Enter в поле Адрес сохраняет и не отправляет форму страницы', async () => {
	const onSubmit = vi.fn();

	await render(
		<form
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			{editor({ defaultValue: '<p>[аб]</p>' })}
		</form>
	);
	await selectByBrackets();
	await clickTool('Ссылка');
	await field('Адрес').fill('site.ru');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => linkDialog().query()).toBeNull();
	expectHtml(lastValue(onValueChange), '<p><a href="https://site.ru" target="_blank">аб</a></p>');
	expect(onSubmit).not.toHaveBeenCalled();
});

test('RT-11: новая картинка получает адрес, подсказку, ширину и высоту', async () => {
	await renderEditor({ defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	await clickTool('Картинка');
	await expect.element(imageDialog()).toBeVisible();
	expect(page.getByRole('button', { name: 'Выбрать файл', exact: true }).query()).toBeNull();
	await field('Адрес').fill('https://example.test/pic.png');
	await field('Подсказка').fill('Фото');
	await field('Ширина').fill('120');
	await field('Высота').fill('80');
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	await expect.poll(() => imageDialog().query()).toBeNull();
	expectHtml(
		lastValue(onValueChange),
		'<p>а<img src="https://example.test/pic.png" alt="Фото" title="Фото" width="120" height="80">б</p>'
	);
});

test('RT-11: картинка без адреса не сохраняется, ошибка у поля Адрес', async () => {
	await renderEditor({ defaultValue: '<p>[]аб</p>' });
	await selectByBrackets();
	await clickTool('Картинка');
	const address = field('Адрес');

	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	await expect.element(imageDialog()).toBeVisible();
	expect(isInvalid(address.element())).toBe(true);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-11: Отмена закрывает окно картинки без изменений', async () => {
	await renderEditor({ defaultValue: '<p>[]аб</p>' });
	await selectByBrackets();
	await clickTool('Картинка');
	await field('Адрес').fill('https://example.test/pic.png');
	await page.getByRole('button', { name: 'Отмена', exact: true }).click();
	await expect.element(imageDialog()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-11: размеры 100, 75, 50, 25 считаются от исходного размера', async () => {
	const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20">'
		+ '<rect width="40" height="20" fill="red"/></svg>';
	const source = `data:image/svg+xml;base64,${btoa(svg)}`;

	await renderEditor({ defaultValue: '<p>[]</p>' });
	await selectByBrackets();
	await clickTool('Картинка');
	const size = field('Размер');

	expect((size.element() as HTMLButtonElement).disabled).toBe(true);
	await field('Адрес').fill(source);
	await expect.poll(() => (size.element() as HTMLButtonElement).disabled, { timeout: 3000 }).toBe(false);
	await size.click();
	expect(page.getByRole('option').elements().map((item) => item.textContent.trim()))
		.toEqual(['100%', '75%', '50%', '25%']);
	await option('50%').click();
	expect((field('Ширина').element() as HTMLInputElement).value).toBe('20');
	expect((field('Высота').element() as HTMLInputElement).value).toBe('10');
});

test('RT-11: клик по картинке выделяет её, кнопка открывает её данные', async () => {
	await renderEditor({
		defaultValue: '<p>аб<img src="https://example.test/pic.png" alt="Старая" title="Старая" width="120" height="80">вг</p>'
	});
	await page.getByRole('img').click();
	await clickTool('Картинка');
	await expect.element(imageDialog()).toBeVisible();
	expect((field('Адрес').element() as HTMLInputElement).value).toBe('https://example.test/pic.png');
	expect((field('Подсказка').element() as HTMLInputElement).value).toBe('Старая');
	expect((field('Ширина').element() as HTMLInputElement).value).toBe('120');
	expect((field('Высота').element() as HTMLInputElement).value).toBe('80');
	await field('Подсказка').fill('Новая');
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	expectHtml(
		lastValue(onValueChange),
		'<p>аб<img src="https://example.test/pic.png" alt="Новая" title="Новая" width="120" height="80">вг</p>'
	);
});

test('RT-11: с onUploadImage в окне картинки есть кнопка Выбрать файл', async () => {
	await renderEditor({
		onUploadImage: vi.fn<(file: File) => Promise<string>>(() => Promise.resolve('https://example.test/pic.png')),
		defaultValue: '<p>[]аб</p>'
	});
	await selectByBrackets();
	await clickTool('Картинка');
	await expect.element(page.getByRole('button', { name: 'Выбрать файл', exact: true })).toBeVisible();
});

test('RT-12: режим HTML показывает исходный код и отключает кнопки', async () => {
	await renderEditor({ defaultValue: '<p><b>аб</b></p>' });
	const height = content().getBoundingClientRect().height;

	await clickTool('HTML');
	const area = page.getByRole('textbox', { name: 'HTML', exact: true });

	await expect.element(area).toBeVisible();
	const textarea = area.element() as HTMLTextAreaElement;

	expect(textarea.value).toBe('<p><b>аб</b></p>');
	expect(Math.round(textarea.getBoundingClientRect().height)).toBe(Math.round(height));
	expect(content().checkVisibility()).toBe(false);
	const toolbarButtons = Array.from(page.getByRole('toolbar').element().querySelectorAll('button'));

	// в Markdown можно перейти сразу
	expect(toolbarButtons.filter((button) => !button.disabled)).toEqual([tool('HTML').element(), tool('Markdown').element()]);
	await expect.element(tool('HTML')).toHaveAttribute('aria-pressed', 'true');
});

test('RT-12: правка HTML сразу уходит в значение и возвращается текстом', async () => {
	await renderEditor({ defaultValue: '<p>аб</p>' });
	await clickTool('HTML');
	const area = page.getByRole('textbox', { name: 'HTML', exact: true });

	await area.fill('<p><i>вг</i></p>');
	expectHtml(lastValue(onValueChange), '<p><i>вг</i></p>');
	await clickTool('HTML');
	await expect.element(area).not.toBeInTheDocument();
	expectHtml(content().innerHTML, '<p><i>вг</i></p>');
});

test('RT-12: посмотрели HTML и вернулись, значение не изменилось', async () => {
	await renderEditor({ defaultValue: '<p>аб</p>' });
	await clickTool('HTML');
	await clickTool('HTML');
	expect(onValueChange).not.toHaveBeenCalled();
	expectHtml(content().innerHTML, '<p>аб</p>');
});

test('RT-13: набранные подряд буквы отменяются одним шагом', async () => {
	await renderEditor({ defaultValue: '<p>аб[]</p>' });
	await selectByBrackets();
	await userEvent.keyboard('вг');
	expectHtml(lastValue(onValueChange), '<p>абвг</p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
	await userEvent.keyboard('д');
	expectHtml(lastValue(onValueChange), '<p>абд</p>');
});

test('RT-13: отмена кнопки возвращает текст и выделение', async () => {
	await renderEditor({ defaultValue: '<p>[аб]вг</p>' });
	await selectByBrackets();
	await clickTool('Жирный');
	expectHtml(lastValue(onValueChange), '<p><strong>аб</strong>вг</p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>абвг</p>');
	expect(window.getSelection()?.toString()).toBe('аб');
});

test('RT-13: Ctrl+Y и Ctrl+Shift+Z повторяют отменённое, на Mac Cmd', async () => {
	await renderEditor({ defaultValue: '<p>[]</p>' });
	await selectByBrackets();
	await userEvent.keyboard('аб');
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '');
	await userEvent.keyboard('{Control>}y{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
	await userEvent.keyboard('{Meta>}z{/Meta}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '');
	await userEvent.keyboard('{Meta>}{Shift>}z{/Shift}{/Meta}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
});

test('RT-13: вставка отменяется', async () => {
	await renderEditor({ defaultValue: '<p>аб[]</p>' });
	await selectByBrackets();
	pasteHtml(content(), '<b>X</b>');
	await expect.poll(() => onValueChange.mock.calls.length).toBeGreaterThan(0);
	expectHtml(lastValue(onValueChange), '<p>аб<b>X</b></p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
});

test('RT-13: сдвиг курсора начинает новый шаг отмены', async () => {
	await renderEditor({ defaultValue: '<p>[]</p>' });
	await selectByBrackets();
	await userEvent.keyboard('аб');
	await userEvent.keyboard('{ArrowLeft}');
	await userEvent.keyboard('в');
	expectHtml(lastValue(onValueChange), '<p>авб</p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '');
});

test('RT-13: смена вида правки начинает новый шаг отмены', async () => {
	await renderEditor({ defaultValue: '<p>аб[]</p>' });
	await selectByBrackets();
	await userEvent.keyboard('вг{Backspace}{Backspace}');
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>абвг</p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
});

test('RT-13: команда начинает новый шаг отмены', async () => {
	await renderEditor({ defaultValue: '<p>[]</p>' });
	await selectByBrackets();
	await userEvent.keyboard('аб');
	await selectAll();
	await clickTool('Жирный');
	expectHtml(lastValue(onValueChange), '<p><strong>аб</strong></p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '');
});

test('RT-13: пауза больше секунды начинает новый шаг отмены', async () => {
	await renderEditor({ defaultValue: '<p>[]</p>' });
	await selectByBrackets();
	await userEvent.keyboard('а');
	await new Promise((resolve) => {
		setTimeout(resolve, 1100);
	});
	await userEvent.keyboard('б');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>а</p>');
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '');
});

test('RT-20: недоступный редактор не получает фокус и не меняется', async () => {
	await render(
		<>
			<input aria-label='До'/>
			<Editor disabled defaultValue='<p>аб</p>' onValueChange={onValueChange}/>
			<input aria-label='После'/>
		</>
	);
	const element = content();

	expect(element.getAttribute('contenteditable')).toBe('false');
	expect(element.getAttribute('aria-disabled')).toBe('true');
	expect(element.hasAttribute('tabindex')).toBe(false);
	expect(element.getAttribute('aria-readonly')).toBeNull();
	(page.getByLabelText('До').element() as HTMLInputElement).focus();
	await userEvent.tab();
	expect(document.activeElement).toBe(page.getByLabelText('После').element());
	await userEvent.keyboard('я');
	expect(content().textContent).toBe('аб');
	await userEvent.click(element, { force: true });
	expect(document.activeElement).not.toBe(element);
	await userEvent.keyboard('я');
	expect(content().textContent).toBe('аб');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-20: только для чтения выделяет, копирует и открывает ссылки', async () => {
	await renderEditor({ readOnly: true, defaultValue: '<p><a href="https://example.test/page">ссылка</a> аб</p>' });
	const element = content();

	expect(element.getAttribute('contenteditable')).toBe('false');
	expect(element.getAttribute('aria-readonly')).toBe('true');
	expect(element.tabIndex).toBe(0);
	await selectAll(element);
	const selection = window.getSelection()?.toString() ?? '';

	expect(selection).toContain('аб');
	let copied = '';
	let copyAllowed = false;

	element.addEventListener('copy', () => {
		copied = window.getSelection()?.toString() ?? '';
	});
	document.addEventListener('copy', (event) => {
		copyAllowed = !event.defaultPrevented;
	}, { once: true });
	await userEvent.keyboard('{ControlOrMeta>}c{/ControlOrMeta}');
	expect(copied).toContain('аб');
	expect(copyAllowed).toBe(true);
	let linkAllowed = false;
	const stopNavigation = (event: MouseEvent) => {
		if (event.target instanceof Element && event.target.closest('a')) {
			linkAllowed = !event.defaultPrevented;
			event.preventDefault();
		}
	};

	document.addEventListener('click', stopNavigation);
	await page.getByRole('link').click();
	document.removeEventListener('click', stopNavigation);
	expect(linkAllowed).toBe(true);
	await userEvent.keyboard('я');
	expect(onValueChange).not.toHaveBeenCalled();
	expect(content().textContent).toContain('аб');
});

test('RT-20: prop invalid ставит aria-invalid на текст', async () => {
	const screen = await renderEditor({ invalid: true, defaultValue: '<p>аб</p>' });

	expect(content().getAttribute('aria-invalid')).toBe('true');
	await screen.rerender(editor({ invalid: false, defaultValue: '<p>аб</p>' }));
	expect(content().getAttribute('aria-invalid')).not.toBe('true');
});

test('RT-21: высота текста 200 по умолчанию и задаётся пропом', async () => {
	const screen = await renderEditor({ defaultValue: '<p>аб</p>' });

	expect(Math.round(content().getBoundingClientRect().height)).toBe(200);
	await screen.rerender(editor({ height: 300, defaultValue: '<p>аб</p>' }));
	await expect.poll(() => Math.round(content().getBoundingClientRect().height)).toBe(300);
});

test('RT-21: height fill занимает всё место', async () => {
	await render(<div style={{ height: 400 }}>{editor({ height: 'fill', className: 'own', defaultValue: '<p>аб</p>' })}</div>);
	const frame = document.querySelector<HTMLElement>('.own');

	if (!frame) {
		throw new Error('Рамка редактора не найдена');
	}

	const frameRect = frame.getBoundingClientRect();
	const contentRect = content().getBoundingClientRect();

	expect(Math.round(frameRect.height)).toBe(400);
	expect(contentRect.height).toBeGreaterThan(200);
	expect(contentRect.bottom).toBeLessThanOrEqual(frameRect.bottom + 1);
});

test('RT-21: тянется только вниз, не ниже 90 пикселей, resize none убирает ручку', async () => {
	const screen = await renderEditor({ defaultValue: '<p>аб</p>' });

	expect(getComputedStyle(content()).resize).toBe('vertical');
	content().style.height = '20px';
	expect(content().getBoundingClientRect().height).toBeGreaterThanOrEqual(90);
	await screen.rerender(editor({ resize: 'none', defaultValue: '<p>аб</p>' }));
	expect(getComputedStyle(content()).resize).toBe('none');
});

test('RT-21: длинный текст прокручивается внутри, кнопки стоят на месте', async () => {
	await renderEditor({ defaultValue: `<p>${'строка '.repeat(2000)}</p>` });
	const element = content();

	expect(Math.round(element.getBoundingClientRect().height)).toBe(200);
	expect(element.scrollHeight).toBeGreaterThan(element.clientHeight);
	const before = tool('Жирный').element().getBoundingClientRect().top;

	element.scrollTop = 100;
	expect(element.scrollTop).toBeGreaterThan(0);
	expect(tool('Жирный').element().getBoundingClientRect().top).toBe(before);
});

test('RT-22: Tab уводит дальше, кнопки это одна остановка с ходом стрелками', async () => {
	await render(
		<>
			<input aria-label='До'/>
			{editor({ defaultValue: '<p>аб</p>' })}
			<input aria-label='После'/>
		</>
	);
	const before = page.getByLabelText('До').element() as HTMLInputElement;
	const after = page.getByLabelText('После').element() as HTMLInputElement;

	before.focus();
	await userEvent.tab();
	expect(page.getByRole('toolbar').element().contains(document.activeElement)).toBe(true);
	expect(document.activeElement?.getAttribute('aria-label')).toBe('Жирный');
	await userEvent.keyboard('{ArrowRight}');
	expect(document.activeElement?.getAttribute('aria-label')).toBe('Курсив');
	await userEvent.keyboard('{ArrowLeft}');
	expect(document.activeElement?.getAttribute('aria-label')).toBe('Жирный');
	await userEvent.tab();
	expect(document.activeElement).toBe(content());
	await userEvent.tab();
	expect(document.activeElement).toBe(after);
});

test('RT-22: клавиши приходят странице первой, Ctrl+Enter не вставляет', async () => {
	const onSubmit = vi.fn();

	await render(
		<form
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			<Editor
				defaultValue='<p>[аб]</p>'
				onValueChange={onValueChange}
				onKeyDown={(event: ReactKeyboardEvent<HTMLDivElement>) => {
					if (event.ctrlKey && event.key === 'Enter') {
						event.preventDefault();
						onSubmit();
					}
				}}
			/>
		</form>
	);
	await selectByBrackets();
	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	expect(onSubmit).toHaveBeenCalledOnce();
	expect(onValueChange).not.toHaveBeenCalled();
	expect(content().textContent).toBe('аб');
});

test('RT-22: Ctrl+Enter без обработчика страницы ничего не вставляет', async () => {
	await renderEditor({ defaultValue: '<p>аб[]</p>' });
	await selectByBrackets();
	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-23: нажатие на кнопку не уводит фокус из текста', async () => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	await clickTool('Жирный');
	expect(document.activeElement).toBe(content());
	expectHtml(lastValue(onValueChange), '<p><strong>аб</strong></p>');
});

test('RT-23: кнопки переносятся на следующую строку при нехватке ширины', async () => {
	await render(<div style={{ width: 180 }}>{editor({ defaultValue: '<p>аб</p>' })}</div>);
	const buttons = Array.from(page.getByRole('toolbar').element().querySelectorAll('button'));
	const tops = buttons.map((button) => Math.round(button.getBoundingClientRect().top));

	expect(new Set(tops).size).toBeGreaterThan(1);
	const first = buttons[0];
	const last = buttons[buttons.length - 1];

	if (!first || !last) {
		throw new Error('Кнопки не найдены');
	}

	expect(last.getBoundingClientRect().top).toBeGreaterThan(first.getBoundingClientRect().top);
});

test('RT-22: Field подписывает редактор и ставит фокус по клику на подпись', async () => {
	const screen = await render(
		<Field.Root error='Заполните текст'>
			<Field.Label>Комментарий</Field.Label>
			<Field.Control><Editor onValueChange={onValueChange}/></Field.Control>
			<Field.Error/>
		</Field.Root>
	);

	expect(page.getByRole('textbox', { name: 'Комментарий' }).element()).toBe(content());
	expect(content().getAttribute('aria-invalid')).toBe('true');
	expect(isInvalid(content())).toBe(true);
	await page.getByText('Комментарий', { exact: true }).click();
	expect(document.activeElement).toBe(content());
	await screen.rerender(
		<Field.Root>
			<Field.Label>Комментарий</Field.Label>
			<Field.Control><Editor onValueChange={onValueChange}/></Field.Control>
		</Field.Root>
	);
	expect(content().getAttribute('aria-invalid')).not.toBe('true');
});

test('RT-3: обязательное поле, из которого стёрли весь текст, в форме считается пустым', async () => {
	const onSave = vi.fn<(values: { text: string }) => void>();

	await render(<RequiredForm initial='<p>а</p>' onSave={onSave}/>);
	await selectAll();
	await userEvent.keyboard('{Backspace}');
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	expect(onSave).not.toHaveBeenCalled();
	await expect.element(page.getByText('Заполните поле')).toBeVisible();
});

test('RT-3: заполненное обязательное поле в форме сохраняется', async () => {
	const onSave = vi.fn<(values: { text: string }) => void>();

	await render(<RequiredForm initial='<p>аб</p>' onSave={onSave}/>);
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
});

test.each([
	'<p><br></p>',
	'<ul><li></li></ul>',
	'<p>&nbsp;</p>\n',
	'<!--x--><p><br></p>',
	'<p title="a > b"></p>'
])('RT-3: пустой HTML из базы %j в форме считается пустым', async (initial) => {
	const onSave = vi.fn<(values: { text: string }) => void>();

	await render(<RequiredForm initial={initial} onSave={onSave}/>);
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	expect(onSave).not.toHaveBeenCalled();
	await expect.element(page.getByText('Заполните поле')).toBeVisible();
});

test.each([
	'<p><img src="/1.png"></p>',
	'<hr>',
	'< 5',
	'<p>< 5</p>'
])('RT-3: %j в форме считается заполненным', async (initial) => {
	const onSave = vi.fn<(values: { text: string }) => void>();

	await render(<RequiredForm initial={initial} onSave={onSave}/>);
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
});

interface RequiredFormProps {
	initial: string;
	onSave: (values: { text: string }) => void;
}

function RequiredForm({
	initial,
	onSave
}: RequiredFormProps) {
	const form = useForm<{ text: string }>({
		initial: { text: initial },
		required: () => ['text'],
		onSave
	});

	return (
		<KitProvider locale='ru'>
			<Form form={form}>
				<FormField form={form} name='text' label='Текст'>
					{(field) => <Editor {...field}/>}
				</FormField>
				<button type='submit'>Сохранить</button>
			</Form>
		</KitProvider>
	);
}
