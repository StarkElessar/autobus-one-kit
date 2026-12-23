import '#styles/tokens.css';

import { type ComponentProps, createRef, useImperativeHandle, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { editorContent, expectHtml, lastValue, selectText, waitFrame } from './editor-test-utils';
import { Editor, type EditorActions } from './index';

type Props = Partial<ComponentProps<typeof Editor>>;

const onValueChange = vi.fn<(value: string) => void>();
const setPageValueRef = createRef<(value: string) => void>();
const actionsRef = createRef<EditorActions>();

const tool = (name: string) => page.getByRole('button', { name, exact: true });
const source = (name = 'Markdown') => page.getByRole('textbox', { name, exact: true });

interface HostProps extends Props {
	initial: string;
	/** Что страница делает со значением, прежде чем отдать его обратно. */
	accept?: (value: string) => string;
}

function Host({ initial, accept = (value) => value, ...rest }: HostProps) {
	const [value, setValue] = useState(initial);

	useImperativeHandle(
		setPageValueRef,
		() => setValue
	);

	return (
		<Editor
			value={value}
			actionsRef={actionsRef}
			onValueChange={(next) => {
				onValueChange(next);
				setValue(accept(next));
			}}
			{...rest}
		/>
	);
}

const open = async (initial: string, props: Omit<HostProps, 'initial'> = {}) => {
	await render(<Host initial={initial} {...props}/>);
};

const change = async (action: () => void) => {
	action();
	await waitFrame(2);
};

const typeAtEnd = async (text: string, after: string) => {
	await selectText(editorContent(), after);
	getSelection()?.collapseToEnd();
	await waitFrame(2);
	await userEvent.keyboard(text);
};

beforeEach(async () => {
	vi.clearAllMocks();
	applyTheme('classic');
	await page.viewport(1000, 800);
});

test('RT-36: кнопка показывает Markdown, повторное нажатие возвращает текст, значение прежнее', async () => {
	await open('<h2>а</h2><p><b>б</b> в</p>');
	await tool('Markdown').click();
	await expect.element(source()).toHaveValue('## а\n\n**б** в');
	await expect.element(source()).toHaveFocus();
	await expect.element(tool('Markdown')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(tool('HTML')).toHaveAttribute('aria-pressed', 'false');
	await expect.element(tool('Жирный')).toBeDisabled();
	expect(editorContent().hidden).toBe(true);
	await tool('Markdown').click();
	await expect.element(source()).not.toBeInTheDocument();
	expectHtml(editorContent().innerHTML, '<h2>а</h2><p><b>б</b> в</p>');
	expect(document.activeElement).toBe(editorContent());
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-36: набранное в Markdown уходит в HTML и видно в тексте', async () => {
	await open('');
	await tool('Markdown').click();
	await source().click();
	await userEvent.keyboard('# а{Enter}{Enter}- б{Enter}- **в**');
	await expect.element(source()).toHaveValue('# а\n\n- б\n- **в**');
	expect(lastValue(onValueChange)).toBe('<h1>а</h1><ul><li>б</li><li><strong>в</strong></li></ul>');
	await tool('Markdown').click();
	expect(editorContent().innerHTML).toBe('<h1>а</h1><ul><li>б</li><li><strong>в</strong></li></ul>');
});

test('RT-36: из HTML сразу в Markdown и обратно', async () => {
	await open('<p>а</p>');
	await tool('HTML').click();
	await source('HTML').fill('<h1>б</h1>');
	await tool('Markdown').click();
	await expect.element(source('HTML')).not.toBeInTheDocument();
	await expect.element(source()).toHaveValue('# б');
	await expect.element(source()).toHaveFocus();
	await source().fill('*в*');
	await tool('HTML').click();
	await expect.element(source('HTML')).toHaveValue('<p><em>в</em></p>');
	await expect.element(source()).not.toBeInTheDocument();
});

test('RT-36: опасное из Markdown странице не уходит, в поле остаётся набранное', async () => {
	const text = '[а](javascript:x()) <img src="/1.png" onerror="x()"> <script>x()</script>';
	await open('');
	await tool('Markdown').click();
	await source().fill(text);
	expect(lastValue(onValueChange)).not.toMatch(/javascript|onerror|script/);
	expect(lastValue(onValueChange)).toContain('<img src="/1.png">');
	await expect.element(source()).toHaveValue(text);
});

test('RT-36: страница сменила значение, в поле новый Markdown', async () => {
	await open('<p>а</p>');
	await tool('Markdown').click();
	await source().fill('б');
	await change(() => {
		setPageValueRef.current?.('<h1>в</h1>');
	});
	await expect.element(source()).toHaveValue('# в');
});

test('RT-37: цвет и выравнивание остаются после правки в Markdown', async () => {
	await open('<p style="text-align: center">а</p><p><span style="color: red">б</span> в</p>');
	await tool('Markdown').click();
	await expect.element(source()).toHaveValue('<p style="text-align: center">а</p>\n\n<span style="color: red">б</span> в');
	await source().click();
	(source().element() as HTMLTextAreaElement).setSelectionRange(999, 999);
	await userEvent.keyboard(' г');
	expect(lastValue(onValueChange)).toBe('<p style="text-align: center">а</p><p><span style="color: red">б</span> в г</p>');
});

test('RT-38: значение в Markdown показывается оформленным, правка уходит в Markdown', async () => {
	await open('# а\n\n**б** в', { valueFormat: 'markdown' });
	expect(editorContent().innerHTML).toBe('<h1>а</h1><p><strong>б</strong> в</p>');
	await typeAtEnd(' г', 'в');
	expect(lastValue(onValueChange)).toBe('# а\n\n**б** в г');
	expect(actionsRef.current?.getHtml()).toBe('<h1>а</h1><p><strong>б</strong> в г</p>');
});

test('RT-38: набранный пробел в конце не пропадает, пока набирают дальше', async () => {
	await open('а', { valueFormat: 'markdown' });
	await typeAtEnd(' б в', 'а');
	expect(lastValue(onValueChange)).toBe('а б в');
	expect(editorContent().textContent).toBe('а б в');
});

test('RT-38: в режиме Markdown значение видно и уходит буквально', async () => {
	await open('а\n===\n\n* б', { valueFormat: 'markdown' });
	await tool('Markdown').click();
	await expect.element(source()).toHaveValue('а\n===\n\n* б');
	await source().fill('а\n===\n\n* [x] б\n* в\n');
	expect(lastValue(onValueChange)).toBe('а\n===\n\n* [x] б\n* в\n');
	await tool('Markdown').click();
	expect(editorContent().textContent).toBe('а бв');
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('RT-38: опасное вырезается и из значения в Markdown', async () => {
	await open('', { valueFormat: 'markdown' });
	await tool('Markdown').click();
	await source().fill('**а**\n\n<img src="/1.png" onerror="x()">');
	expect(lastValue(onValueChange)).toBe('**а**\n\n![](/1.png)');
});

test('RT-38: режим HTML правит то же значение', async () => {
	await open('**а**', { valueFormat: 'markdown' });
	await tool('HTML').click();
	await expect.element(source('HTML')).toHaveValue('<p><strong>а</strong></p>');
	await source('HTML').fill('<h1>б</h1>');
	expect(lastValue(onValueChange)).toBe('# б');
	await expect.element(source('HTML')).toHaveValue('<h1>б</h1>');
});

test('RT-38: страница вернула то же в другой записи, текст под руками не меняется', async () => {
	await open('**а**', { valueFormat: 'markdown', accept: (value) => value.replaceAll('**', '__') });
	const strong = editorContent().querySelector('strong');
	await typeAtEnd('б', 'а');
	expect(lastValue(onValueChange)).toBe('**аб**');
	expect(editorContent().querySelector('strong')).toBe(strong);
	await userEvent.keyboard('в');
	expect(lastValue(onValueChange)).toBe('**абв**');
});

test('RT-38: стёрли всё, значение пустое', async () => {
	await open('**а**', { valueFormat: 'markdown' });
	await selectText(editorContent(), 'а');
	await userEvent.keyboard('{Delete}');
	expect(lastValue(onValueChange)).toBe('');
});

test.each([
	{ valueFormat: 'html', value: '<p>а</p>', added: '<p>а</p><p><strong>б</strong></p>' },
	{ valueFormat: 'markdown', value: 'а', added: 'а\n\n**б**' }
] as const)('RT-39: в режиме Markdown insertHtml дописывает, setHtml заменяет, значение $valueFormat', async ({ added, ...props }) => {
	await open(props.value, { valueFormat: props.valueFormat });
	await tool('Markdown').click();
	await change(() => {
		actionsRef.current?.insertHtml('<p><b onclick="x()">б</b></p>');
	});
	await expect.element(source()).toHaveValue('а\n\n**б**');
	expect(lastValue(onValueChange)).toBe(added);
	await change(() => {
		actionsRef.current?.setHtml('<h1>в</h1>');
	});
	await expect.element(source()).toHaveValue('# в');
	expect(actionsRef.current?.getHtml()).toBe('<h1>в</h1>');
});

test('RT-39: insertHtml в пустой Markdown не начинается с пустых строк', async () => {
	await open('');
	await tool('Markdown').click();
	await change(() => {
		actionsRef.current?.insertHtml('<p>а</p>');
		actionsRef.current?.insertHtml('<p>б</p>');
	});
	await expect.element(source()).toHaveValue('а\n\nб');
});

test('RT-39: insertHtml после пустых строк в конце отделяется одной', async () => {
	await open('');
	await tool('Markdown').click();
	await source().fill('а\n\n\n');
	await change(() => {
		actionsRef.current?.insertHtml('<p>б</p>');
	});
	await expect.element(source()).toHaveValue('а\n\nб');
});

test.each([
	{ valueFormat: 'markdown', value: '* аб' },
	{ valueFormat: 'html', value: '<P>аб</P>' }
] as const)('RT-2: команда, которая ничего не изменила, не трогает значение $value', async ({ valueFormat, value }) => {
	await open(value, { valueFormat });
	await selectText(editorContent(), 'аб');
	getSelection()?.collapseToEnd();
	await waitFrame(2);
	await userEvent.keyboard('{Control>}b{/Control}');
	await userEvent.keyboard('{Control>}b{/Control}');
	expect(onValueChange).not.toHaveBeenCalled();
	await userEvent.keyboard('в');
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('RT-12: режим HTML показывает значение страницы буквально', async () => {
	await open('<P>а</P>');
	await tool('HTML').click();
	await expect.element(source('HTML')).toHaveValue('<P>а</P>');
});

test('RT-38: Enter внутри кода оставляет его блоком кода', async () => {
	await open('```ts\nаб\n```', { valueFormat: 'markdown' });
	await typeAtEnd('{Enter}в', 'аб');
	expect(lastValue(onValueChange)).toBe('```ts\nаб\nв\n```');
});
