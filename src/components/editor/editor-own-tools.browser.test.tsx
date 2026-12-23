import '#styles/tokens.css';

import { type ComponentProps, createRef, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Checkbox } from '#components/checkbox';
import { Field } from '#components/field';
import { Window } from '#components/window';
import { applyTheme } from '#storybook/themes';

import { editorContent, expectHtml, installTrap, lastValue, selectText, trapCalls, waitFrame } from './editor-test-utils';
import { basicEditorTools, Editor, type EditorActions, EditorButton, useEditor } from './index';

const onValueChange = vi.fn<(value: string) => void>();
const tool = (name: string) => page.getByRole('button', { name, exact: true });
const source = () => page.getByRole('textbox', { name: 'HTML' });

/** Как помощник на странице: окно берёт текст редактора, «Применить» заменяет весь текст, «Вставить» добавляет. */
function Assistant() {
	const editor = useEditor();
	const [draft, setDraft] = useState<string | null>(null);

	return (
		<>
			<EditorButton
				onClick={() => {
					setDraft(editor.getHtml());
				}}
			>
				Помощник
			</EditorButton>
			{draft !== null && (
				<Window.Root
					modal
					title='Помощник'
					onClose={() => {
						setDraft(null);
					}}
				>
					<Window.Content>
						<input
							autoFocus
							aria-label='Черновик'
							value={draft}
							onChange={(event) => {
								setDraft(event.currentTarget.value);
							}}
						/>
						<button
							type='button'
							onClick={() => {
								editor.setHtml(draft);
								setDraft(null);
							}}
						>
							Применить
						</button>
						<button
							type='button'
							onClick={() => {
								editor.insertHtml('<b>X</b>');
								setDraft(null);
							}}
						>
							Вставить
						</button>
					</Window.Content>
				</Window.Root>
			)}
		</>
	);
}

const actionsRef = createRef<EditorActions>();

const actions = () => {
	if (!actionsRef.current) {
		throw new Error('Команды редактора недоступны');
	}

	return actionsRef.current;
};

const own = [...basicEditorTools, <Assistant key='assistant'/>];

/** `[]` это курсор, он стоит после буквы. В значение скобки не попадают. */
const open = async (html: string, props: Partial<ComponentProps<typeof Editor>> = {}) => {
	const [before = '', after] = html.split('[]');
	const result = await render(
		<Editor
			actionsRef={actionsRef}
			defaultValue={before + (after ?? '')}
			tools={own}
			onValueChange={onValueChange}
			{...props}
		/>
	);

	if (after !== undefined) {
		await selectText(editorContent(), before.slice(-1));
		getSelection()?.collapseToEnd();
		await waitFrame(2);
	}

	return result;
};

beforeEach(async () => {
	vi.clearAllMocks();
	applyTheme('classic');
	await page.viewport(1000, 800);
});

test('RT-19: setHtml заменяет весь текст, страница получает его один раз', async () => {
	await open('<p>а[]б</p><ul><li>в</li></ul>');
	actions().setHtml('<h2>План</h2><p>текст</p>');
	await waitFrame(2);
	expectHtml(editorContent().innerHTML, '<h2>План</h2><p>текст</p>');
	expect(onValueChange).toHaveBeenCalledTimes(1);
	expect(lastValue(onValueChange)).toBe('<h2>План</h2><p>текст</p>');
	expect(actions().getHtml()).toBe('<h2>План</h2><p>текст</p>');
});

test('RT-19: setHtml отменяется одним шагом и повторяется', async () => {
	await open('<p>а[]б</p>');
	await userEvent.keyboard('я');
	actions().setHtml('<p>новый</p>');
	await waitFrame(2);
	await userEvent.keyboard('{Control>}z{/Control}');
	expect(lastValue(onValueChange)).toBe('<p>аяб</p>');
	await userEvent.keyboard('{Control>}y{/Control}');
	expect(lastValue(onValueChange)).toBe('<p>новый</p>');
});

test('RT-19: после setHtml набор продолжается в конце текста', async () => {
	await open('<p>а[]б</p>');
	actions().setHtml('<p>раз</p><p>два</p>');
	await waitFrame(2);
	await userEvent.keyboard('я');
	expect(lastValue(onValueChange)).toBe('<p>раз</p><p>двая</p>');
});

test('RT-19: setHtml вырезает опасное', async () => {
	installTrap();
	await open('<p>аб</p>');
	actions().setHtml('<p onclick="1">X<img src="x" onerror="window.__editorTrap(\'img\')"></p><script>1</script>');
	await waitFrame(3);
	expect(trapCalls()).toEqual([]);
	expect(lastValue(onValueChange)).toBe('<p>X<img src="x"></p>');
});

test('RT-19: setHtml пустой строкой очищает поле, подсказка снова видна', async () => {
	await open('<p>аб</p>');
	actions().setHtml('');
	await waitFrame(2);
	expect(lastValue(onValueChange)).toBe('');
	expect(editorContent().dataset.placeholder).toBe('Введите данные');
});

test('RT-19: в режиме HTML setHtml меняет код, getHtml отдаёт значение', async () => {
	await open('<p>аб</p>');
	await tool('HTML').click();
	actions().setHtml('<p>новый</p>');
	await expect.element(source()).toHaveValue('<p>новый</p>');
	expect(actions().getHtml()).toBe('<p>новый</p>');
	await tool('HTML').click();
	expectHtml(editorContent().innerHTML, '<p>новый</p>');
});

test.each(['disabled', 'readOnly'] as const)('RT-19: при %s setHtml и insertHtml ничего не меняют', async (name) => {
	await open('<p>аб</p>', { [name]: true });
	actions().setHtml('<p>новый</p>');
	actions().insertHtml('<p>новый</p>');
	await waitFrame(2);
	expect(onValueChange).not.toHaveBeenCalled();
	expect(actions().getHtml()).toBe('<p>аб</p>');
});

test('RT-19: setHtml закрывает открытое окно редактора', async () => {
	await open('<p>а[]б</p>');
	await tool('Ссылка').click();
	await expect.element(page.getByRole('dialog', { name: 'Ссылка' })).toBeVisible();
	actions().setHtml('<p>новый</p>');
	await expect.element(page.getByRole('dialog', { name: 'Ссылка' })).not.toBeInTheDocument();
});

test('RT-19: getHtml сразу после замены отдаёт новый текст', async () => {
	await open('<p>аб</p>');
	actions().setHtml('<p>новый</p>');
	expect(actions().getHtml()).toBe('<p>новый</p>');
});

test('RT-19: setHtml не забирает фокус у другого поля', async () => {
	await render(
		<>
			<Editor actionsRef={actionsRef} defaultValue='<p>аб</p>' onValueChange={onValueChange}/>
			<input aria-label='Соседнее поле'/>
		</>
	);
	await page.getByLabelText('Соседнее поле').click();
	actions().setHtml('<p>новый</p>');
	await waitFrame(2);
	await expect.element(page.getByLabelText('Соседнее поле')).toHaveFocus();
});

test('RT-24: свой инструмент берёт текст редактора и заменяет его целиком, замена отменяется', async () => {
	await open('<p>а[]б</p>');
	await tool('Помощник').click();
	await expect.element(page.getByLabelText('Черновик')).toHaveValue('<p>аб</p>');
	await page.getByLabelText('Черновик').fill('<p>новый</p>');
	await tool('Применить').click();
	await waitFrame(2);
	expect(lastValue(onValueChange)).toBe('<p>новый</p>');
	expect(document.activeElement).toBe(editorContent());
	await userEvent.keyboard('я');
	expect(lastValue(onValueChange)).toBe('<p>новыйя</p>');
	await userEvent.keyboard('{Control>}z{/Control}{Control>}z{/Control}');
	expect(lastValue(onValueChange)).toBe('<p>аб</p>');
});

test('RT-24: окно своего инструмента вставляет на место курсора, набор идёт следом', async () => {
	await open('<p>а[]б</p>');
	await tool('Помощник').click();
	await tool('Вставить').click();
	await waitFrame(2);
	expect(lastValue(onValueChange)).toBe('<p>а<b>X</b>б</p>');
	await userEvent.keyboard('я');
	expect(editorContent().textContent).toBe('аXяб');
});

test('RT-24: окно своего инструмента закрыли без изменений, курсор на прежнем месте', async () => {
	await open('<p>а[]б</p>');
	await tool('Помощник').click();
	await page.getByLabelText('Черновик').click();
	await userEvent.keyboard('{Escape}');
	await waitFrame(2);
	await userEvent.keyboard('я');
	expect(lastValue(onValueChange)).toBe('<p>аяб</p>');
});

test('RT-24: клавиатурой вернулись в текст, курсор там же, а мышь ставит его сама', async () => {
	await render(
		<>
			<Editor defaultValue='<p>абвгд</p>' onValueChange={onValueChange}/>
			<input aria-label='Соседнее поле'/>
		</>
	);
	await selectText(editorContent(), 'б');
	getSelection()?.collapseToEnd();
	await waitFrame(2);
	await page.getByLabelText('Соседнее поле').click();
	editorContent().focus();
	await userEvent.keyboard('я');
	expect(lastValue(onValueChange)).toBe('<p>абявгд</p>');
	await page.getByLabelText('Соседнее поле').click();
	await userEvent.click(editorContent(), { position: { x: 300, y: 12 } });
	await userEvent.keyboard('ю');
	expect(lastValue(onValueChange)).toBe('<p>абявгдю</p>');
});

test('RT-24: место выбрали мышью, окно закрыли, курсор там же', async () => {
	await open('<p>абвгд</p>');
	await userEvent.click(editorContent(), { position: { x: 14, y: 12 } });
	await userEvent.click(editorContent(), { position: { x: 300, y: 12 } });
	await tool('Помощник').click();
	await page.getByLabelText('Черновик').click();
	await userEvent.keyboard('{Escape}');
	await waitFrame(2);
	await userEvent.keyboard('я');
	expect(lastValue(onValueChange)).toBe('<p>абвгдя</p>');
});

test.each([
	{ name: 'палец выбрал место до фокуса, оно и остаётся', type: 'pointerup', result: '<p>абвгяд</p>' },
	{ name: 'палец прокручивал, фокус вернулся сам', type: 'pointercancel', result: '<p>абявгд</p>' }
])('RT-24: $name', async ({ type, result }) => {
	await open('<p>аб[]вгд</p>');
	editorContent().blur();
	await waitFrame(2);
	editorContent().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
	editorContent().dispatchEvent(new PointerEvent(type, { bubbles: true }));
	const text = editorContent().querySelector('p')?.firstChild ?? null;
	getSelection()?.collapse(text, 4);
	editorContent().focus();
	await waitFrame(2);
	await userEvent.keyboard('я');
	expect(lastValue(onValueChange)).toBe(result);
});

test('RT-24: вернулись на вкладку браузера, выделение справа налево не развернулось', async () => {
	await open('<p>абв[]гд</p>');
	await userEvent.keyboard('{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}');
	await waitFrame(2);
	editorContent().dispatchEvent(new FocusEvent('focus'));
	await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
	expect(getSelection()?.toString()).toBe('абв');
});

test('RT-24: EditorButton не уводит фокус из текста, по ней ходят стрелки', async () => {
	await open('<p>а[]б</p>', { tools: ['bold', <EditorButton key='own'>Своя</EditorButton>, 'italic'] });
	await tool('Своя').click();
	expect(document.activeElement).toBe(editorContent());
	tool('Жирный').element().focus();
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(tool('Своя')).toHaveFocus();
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(tool('Курсив')).toHaveFocus();
});

test('RT-24: EditorButton недоступна вместе с кнопками редактора и по решению страницы', async () => {
	const tools = [
		'html',
		<EditorButton key='own'>Своя</EditorButton>,
		<EditorButton key='off' disabled>Закрыта</EditorButton>
	] as const;
	const { rerender } = await open('<p>аб</p>', { tools });

	await expect.element(tool('Своя')).toBeEnabled();
	await expect.element(tool('Закрыта')).toBeDisabled();
	await tool('HTML').click();
	await expect.element(tool('Своя')).toBeDisabled();
	await tool('HTML').click();
	await expect.element(tool('Своя')).toBeEnabled();
	await rerender(<Editor readOnly defaultValue='<p>аб</p>' tools={tools}/>);
	await expect.element(tool('Своя')).toBeDisabled();
	await rerender(<Editor disabled defaultValue='<p>аб</p>' tools={tools}/>);
	await expect.element(tool('Своя')).toBeDisabled();
});

test('RT-24: у флажка на панели своя подпись, ошибка поля к нему не относится', async () => {
	await render(
		<Field.Root error='Заполните поле'>
			<Field.Label>Комментарий</Field.Label>
			<Field.Control>
				<Editor
					defaultValue=''
					tools={[...basicEditorTools, <Checkbox key='agent'>Отправить агенту</Checkbox>, <Checkbox key='bare'/>]}
				/>
			</Field.Control>
			<Field.Error/>
		</Field.Root>
	);
	const [named, bare] = Array.from(document.querySelectorAll('[role="toolbar"] [data-check-control]'));

	expect(editorContent().getAttribute('aria-invalid')).toBe('true');
	expect(named?.hasAttribute('data-invalid')).toBe(false);
	expect(bare?.querySelector('input')?.hasAttribute('aria-labelledby')).toBe(false);
	await page.getByText('Отправить агенту').click();
	await expect.element(page.getByRole('checkbox', { name: 'Отправить агенту' })).toBeChecked();
});

test('RT-24: useEditor вне панели редактора сообщает об ошибке', async () => {
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
	await expect(render(<EditorButton>Своя</EditorButton>)).rejects.toThrow('работают только внутри tools');
});
