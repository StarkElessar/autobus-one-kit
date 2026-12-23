import '#styles/tokens.css';

import { type ComponentProps } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { applyTheme } from '#storybook/themes';

import {
	dispatchKeyDown,
	drop,
	editorContent,
	expectHtml,
	lastValue,
	paste,
	pointAtText,
	selectByBrackets,
	selectText,
	waitFrame
} from './editor-test-utils';
import { Editor } from './index';

const onValueChange = vi.fn<(value: string) => void>();
const picture = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';

const tool = (name: string) => page.getByRole('button', { name, exact: true });
const save = () => page.getByRole('button', { name: 'Сохранить', exact: true }).click();

const open = async (html: string, props: Partial<ComponentProps<typeof Editor>> = {}) => {
	await render(
		<>
			<Editor defaultValue={html} onValueChange={onValueChange} {...props}/>
			<input aria-label='Соседнее поле'/>
			<b data-outside>снаружи</b>
		</>
	);

	if (html.includes('[')) {
		await selectByBrackets();
	}
};

const beforeInput = (inputType: string) => editorContent().dispatchEvent(
	new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true })
);

const drag = (type: string, file?: File) => {
	const dataTransfer = new DataTransfer();

	if (file) {
		dataTransfer.items.add(file);
	}

	return editorContent().dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
};

const imageFile = () => new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' });

beforeEach(async () => {
	vi.clearAllMocks();
	applyTheme('classic');
	await page.viewport(1000, 800);
});

test('RT-6: меню телефона ставит жирный своим тегом, чужие команды не проходят', async () => {
	await open('<p>[аб]</p>');
	expect(beforeInput('formatBold')).toBe(false);
	expectHtml(lastValue(onValueChange), '<p><strong>аб</strong></p>');
	expect(beforeInput('formatJustifyCenter')).toBe(false);
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('RT-13: отмена и повтор из меню браузера', async () => {
	await open('<p>[аб]</p>');
	await tool('Жирный').click();
	expect(beforeInput('historyUndo')).toBe(false);
	expect(lastValue(onValueChange)).toBe('<p>аб</p>');
	expect(beforeInput('historyRedo')).toBe(false);
	expect(lastValue(onValueChange)).toBe('<p><strong>аб</strong></p>');
});

test('RT-13: команда, которая ничего не изменила, шагом отмены не считается', async () => {
	await open('<p>а[]</p>');
	await userEvent.keyboard('б');
	await tool('Очистить формат').click();
	await tool('Очистить формат').click();
	await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
	expect(lastValue(onValueChange)).toBe('<p>а</p>');
});

test('RT-2: набор иероглифов поверх двух абзацев сначала склеивает их', async () => {
	await open('<h2>а[б</h2><p>в]г</p>');
	editorContent().dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
	expect(lastValue(onValueChange)).toBe('<h2>аг</h2>');
});

test('RT-5: Shift отпустили в другом окне, Enter снова переносит строку', async () => {
	await open('<p>а[]б</p>');
	dispatchKeyDown(editorContent(), { key: 'Shift', shiftKey: true });
	await page.getByLabelText('Соседнее поле').click();
	await selectText(editorContent(), 'а');
	getSelection()?.collapseToEnd();
	beforeInput('insertParagraph');
	expect(lastValue(onValueChange)).toBe('<p>а<br>б</p>');
});

test('RT-22: Ctrl+Enter браузеру не достаётся', async () => {
	await open('<p>а[]</p>');
	expect(dispatchKeyDown(editorContent(), { key: 'Enter', code: 'Enter', ctrlKey: true })).toBe(false);
});

test('RT-6: выделили жирный текст вне редактора, кнопка не нажата', async () => {
	await open('<p>[аб]</p>');
	const outside = document.querySelector('[data-outside]');
	getSelection()?.selectAllChildren(outside as Element);
	await waitFrame(2);
	await expect.element(tool('Жирный')).not.toHaveAttribute('aria-pressed', 'true');
});

test('RT-10: клик по ссылке в тексте не уводит со страницы', async () => {
	await open('<p><a href="#away">ссылка</a></p>');
	const click = new MouseEvent('click', { bubbles: true, cancelable: true });
	expect(editorContent().querySelector('a')?.dispatchEvent(click)).toBe(false);
});

test('RT-10: у ссылки в той же вкладке флажок снят и остаётся снятым', async () => {
	await open('<p><a href="/x">аб</a></p>');
	await selectText(editorContent(), 'аб');
	await tool('Ссылка').click();
	await expect.element(page.getByRole('checkbox')).not.toBeChecked();
	await save();
	expect(editorContent().querySelector('a')?.hasAttribute('target')).toBe(false);
});

test.each(['Ссылка', 'Картинка'])('RT-10: окно «%s» не отправляет форму страницы', async (name) => {
	const onSubmit = vi.fn<() => void>();
	const onChange = vi.fn<() => void>();
	await render(
		<form onSubmit={onSubmit} onChange={onChange}>
			<Editor defaultValue='<p>аб</p>'/>
		</form>
	);
	await tool(name).click();
	await page.getByLabelText('Адрес').fill('/x');
	await save();
	await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
	expect(onSubmit).not.toHaveBeenCalled();
	expect(onChange).not.toHaveBeenCalled();
});

test('RT-11: подсказка берётся из title, стёртые размеры убираются', async () => {
	await open(`<p><img src="${picture}" title="Схема" width="40" height="20"></p>`);
	await userEvent.click(editorContent().querySelector('img') as Element);
	await tool('Картинка').click();
	await expect.element(page.getByLabelText('Подсказка')).toHaveValue('Схема');
	await page.getByLabelText('Ширина').fill('');
	await page.getByLabelText('Высота').fill('');
	await save();
	expect(lastValue(onValueChange)).not.toMatch(/width|height/);
});

test('RT-17: файл в окне заменяет картинку, прежние размеры к ней не относятся', async () => {
	await open(`<p><img src="${picture}" width="40" height="20"></p>`, { onUploadImage: () => Promise.resolve('/new.png') });
	await userEvent.click(editorContent().querySelector('img') as Element);
	await tool('Картинка').click();
	await userEvent.upload(document.querySelector('input[type=file]') as Element, imageFile());
	await expect.element(page.getByLabelText('Адрес')).toHaveValue('/new.png');
	await expect.element(page.getByLabelText('Ширина')).toHaveValue('');
});

test('RT-14: из Excel приходит таблица, а не её снимок', async () => {
	await open('<p>[]</p>');
	paste(editorContent(), { html: '<table><tr><td>1</td></tr></table>', text: '1', files: [imageFile()] });
	expect(editorContent().querySelector('td')?.textContent).toBe('1');
	expect(editorContent().querySelector('img')).toBeNull();
});

test('RT-18: файл над редактором не открывается вместо страницы', async () => {
	await open('<p>а</p>');
	expect(drag('dragover', imageFile())).toBe(false);
	expect(drag('dragover')).toBe(true);
});

test('RT-18: с Ctrl свой текст копируется, чужой после него вставляется как обычно', async () => {
	await open('<p><b id="own">[аб]</b></p><p>вг</p>');
	drag('dragstart');
	const target = pointAtText(editorContent(), 'вг');
	const place = document.elementFromPoint(target.clientX, target.clientY) as Element;
	place.dispatchEvent(new DragEvent('drop', {
		bubbles: true,
		cancelable: true,
		ctrlKey: true,
		dataTransfer: new DataTransfer(),
		...target
	}));
	expect(editorContent().querySelectorAll('b')).toHaveLength(2);
	expect(editorContent().querySelectorAll('#own')).toHaveLength(1);
	drop(editorContent(), { text: 'чужой' }, pointAtText(editorContent(), 'вг'));
	expect(editorContent().textContent).toContain('чужой');
});

test('RT-8: страница увела фокус при открытой палитре, редактор его не забирает', async () => {
	await open('<p>[аб]</p>');
	await tool('Цвет текста').click();
	await expect.element(page.getByRole('option').first()).toBeVisible();
	const other = page.getByLabelText('Соседнее поле').element() as HTMLElement;
	other.focus();
	tool('Цвет текста').element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
	await waitFrame(2);
	expect(document.activeElement).toBe(other);
});

test('RT-3: правка убирает ошибку поля', async () => {
	const onErrorClear = vi.fn<() => void>();
	await render(
		<Field.Root error='Заполните' onErrorClear={onErrorClear}>
			<Field.Label>Текст</Field.Label>
			<Field.Control><Editor defaultValue='<p>а[]</p>'/></Field.Control>
		</Field.Root>
	);
	await selectByBrackets();
	await userEvent.keyboard('б');
	expect(onErrorClear).toHaveBeenCalled();
});
