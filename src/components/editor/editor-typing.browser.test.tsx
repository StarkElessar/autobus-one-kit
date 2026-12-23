import '#styles/tokens.css';

import { type ComponentProps, createRef, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import {
	editorContent,
	expectHtml,
	lastValue,
	pasteFile,
	selectByBrackets,
	selectText,
	waitFrame
} from './editor-test-utils';
import { Editor, type EditorActions } from './index';

const onValueChange = vi.fn<(value: string) => void>();
const picture = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';

const tool = (name: string) => page.getByRole('button', { name, exact: true });

const renderEditor = (props: Partial<ComponentProps<typeof Editor>> = {}) => render(
	<>
		<Editor onValueChange={onValueChange} {...props}/>
		<input aria-label='Соседнее поле'/>
	</>
);

const imageFile = () => new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' });

beforeEach(async () => {
	vi.clearAllMocks();
	applyTheme('classic');
	await page.viewport(1000, 800);
});

test.each([
	['<h2>аб</h2><p>[]вг</p>', '{Backspace}', '<h2>абвг</h2>'],
	['<p>аб[]</p><h2>вг</h2>', '{Delete}', '<p>абвг</p>'],
	['<h2>а[б</h2><p>в]г</p>', 'я', '<h2>аяг</h2>'],
	['<h2>а[б</h2><p>в]г</p>', '{Backspace}', '<h2>аг</h2>'],
	['<p>аб</p><ul><li>[]вг</li><li>д</li></ul>', '{Backspace}', '<p>абвг</p><ul><li>д</li></ul>'],
	['<p>а <strong>б[]</strong></p>', '{Backspace}в', '<p>а <strong>в</strong></p>'],
	['<p>аб</p><p>[]</p>', '{Backspace}', '<p>аб</p>']
])('RT-2: %s и %s: браузер не дописывает свои стили', async (before, keys, after) => {
	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	await userEvent.keyboard(keys);
	expectHtml(lastValue(onValueChange), after);
});

test('RT-13: удаление через границу абзацев отменяется вместе с выделением', async () => {
	await renderEditor({ defaultValue: '<h2>а[б</h2><p>в]г</p>' });
	await selectByBrackets();
	await userEvent.keyboard('{Backspace}');
	await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
	expectHtml(lastValue(onValueChange), '<h2>аб</h2><p>вг</p>');
	expect(getSelection()?.toString().replace(/\s/g, '')).toBe('бв');
});

test('RT-2: страница не приняла правку, текст прежний', async () => {
	await renderEditor({ value: '<p>аб[]</p>' });
	await selectByBrackets();
	await userEvent.keyboard('в');
	await waitFrame();
	expect(lastValue(onValueChange)).toBe('<p>абв</p>');
	expect(editorContent().textContent).toBe('аб[]');
});

test('RT-2: значением владеет страница, курсор при наборе стоит на месте', async () => {
	function Page() {
		const [value, setValue] = useState('<p>аг</p>');

		return <Editor value={value} onValueChange={setValue}/>;
	}

	await render(<Page/>);
	await selectText(editorContent(), 'а');
	await userEvent.keyboard('{ArrowRight}бв');
	expect(editorContent().innerHTML).toBe('<p>абвг</p>');
});

test('RT-21: после Enter внизу текст прокручивается к курсору', async () => {
	await renderEditor({ defaultValue: `${'<p>строка</p>'.repeat(30)}<p>конец[]</p>` });
	await selectByBrackets();
	const content = editorContent();
	content.scrollTop = content.scrollHeight;
	await userEvent.keyboard('{Enter}{Enter}{Enter}{Enter}');
	expect(content.scrollTop + content.clientHeight).toBeGreaterThan(content.scrollHeight - 30);
});

test('RT-8: палитру закрыл клик в другое поле: фокус остаётся там', async () => {
	await renderEditor({ defaultValue: '<p>[аб]</p>' });
	await selectByBrackets();
	await tool('Цвет текста').click();
	await expect.element(page.getByRole('option').first()).toBeVisible();
	await page.getByLabelText('Соседнее поле').click();
	await expect.element(page.getByRole('option').first()).not.toBeInTheDocument();
	expect(document.activeElement).toBe(page.getByLabelText('Соседнее поле').element());
});

test('RT-8: повторное нажатие закрывает палитру, цвет под курсором в ней отмечен', async () => {
	await renderEditor({ defaultValue: '<p><span style="color:#ed1c24">[аб]</span></p>' });
	await selectByBrackets();
	await tool('Цвет текста').click();
	await expect.element(page.getByRole('option', { selected: true })).toHaveAttribute('aria-label', '#ed1c24');
	await tool('Цвет текста').click();
	await expect.element(page.getByRole('option').first()).not.toBeInTheDocument();
	expect(document.activeElement).toBe(editorContent());
	expect(getSelection()?.toString()).toBe('аб');
});

test('RT-19: insertHtml не забирает фокус у другого поля', async () => {
	const actionsRef = createRef<EditorActions>();
	await renderEditor({ defaultValue: '<p>а[]в</p>', actionsRef });
	await selectByBrackets();
	await page.getByLabelText('Соседнее поле').click();
	actionsRef.current?.insertHtml('<b>б</b>');
	expectHtml(lastValue(onValueChange), '<p>а<b>б</b>в</p>');
	expect(document.activeElement).toBe(page.getByLabelText('Соседнее поле').element());
	actionsRef.current?.insertHtml('г');
	expectHtml(lastValue(onValueChange), '<p>а<b>бг</b>в</p>');
});

test('RT-17: отмена и повтор во время загрузки: картинка получает свой адрес', async () => {
	let finish: (address: string) => void = () => undefined;
	await renderEditor({
		defaultValue: '<p>а[]</p>',
		onUploadImage: () => new Promise((resolve) => {
			finish = resolve;
		})
	});
	await selectByBrackets();
	pasteFile(editorContent(), imageFile());
	expect(editorContent().querySelectorAll('img')).toHaveLength(1);
	expectHtml(lastValue(onValueChange), '<p>а</p>');
	await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
	finish(picture);
	await waitFrame(2);
	expect(editorContent().querySelector('img')).toBeNull();
	await userEvent.keyboard('{ControlOrMeta>}y{/ControlOrMeta}');
	expectHtml(lastValue(onValueChange), `<p>а<img src="${picture}"></p>`);
});

test('RT-17: загрузка закончилась в режиме HTML, правка кода остаётся', async () => {
	let finish: (address: string) => void = () => undefined;
	await renderEditor({
		defaultValue: '<p>а[]</p>',
		onUploadImage: () => new Promise((resolve) => {
			finish = resolve;
		})
	});
	await selectByBrackets();
	pasteFile(editorContent(), imageFile());
	await tool('HTML').click();
	await page.getByRole('textbox', { name: 'HTML' }).fill('<p>код</p>');
	finish(picture);
	await waitFrame(2);
	expect(lastValue(onValueChange)).toBe('<p>код</p>');
	await tool('HTML').click();
	expect(editorContent().innerHTML).toBe('<p>код</p>');
});

test('RT-17: страница сменила значение во время загрузки, лишней правки нет', async () => {
	let finish: (address: string) => void = () => undefined;
	const props = {
		onValueChange,
		onUploadImage: () => new Promise<string>((resolve) => {
			finish = resolve;
		})
	};
	const view = await render(<Editor {...props} value='<p>а</p>'/>);
	pasteFile(editorContent(), imageFile());
	await view.rerender(<Editor {...props} value='<P>другой<BR></P>'/>);
	finish(picture);
	await waitFrame(2);
	expect(onValueChange).not.toHaveBeenCalled();
	expect(editorContent().textContent).toBe('другой');
});

test('RT-17: пока картинка загружается, подсказка поверх неё не стоит', async () => {
	await renderEditor({ onUploadImage: () => new Promise(() => undefined) });
	editorContent().focus();
	expect(editorContent().dataset['placeholder']).toBe('Введите данные');
	pasteFile(editorContent(), imageFile());
	await waitFrame();
	expect(editorContent().dataset['placeholder']).toBeUndefined();
});

test('RT-12: скрипт из режима HTML в текст не попадает', async () => {
	await renderEditor({ defaultValue: '<p>а</p>' });
	await tool('HTML').click();
	await page.getByRole('textbox', { name: 'HTML' }).fill('<p onclick="x()">б</p><script>x()</script>');
	await tool('HTML').click();
	expect(editorContent().innerHTML).toBe('<p>б</p>');
	expect(document.activeElement).toBe(editorContent());
});

test('RT-22: обработчик страницы может забрать вставку и клавишу себе', async () => {
	await renderEditor({
		defaultValue: '<p>[аб]</p>',
		onKeyDown: (event) => {
			event.preventDefault();
		}
	});
	await selectByBrackets();
	await userEvent.keyboard('{ControlOrMeta>}b{/ControlOrMeta}');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-6: два редактора на странице не мешают друг другу', async () => {
	await render(
		<>
			<Editor defaultValue='<p>первый</p>'/>
			<div data-second>
				<Editor defaultValue='<p>второй</p>' onValueChange={onValueChange}/>
			</div>
		</>
	);
	await selectText(editorContent(), 'первый');
	await page.elementLocator(document.querySelector('[data-second]') as Element).getByRole('button', { name: 'Жирный' }).click();
	expect(editorContent().innerHTML).toBe('<p>первый</p>');
});
