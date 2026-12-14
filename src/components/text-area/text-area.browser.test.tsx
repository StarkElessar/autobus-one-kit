import '#styles/tokens.css';

import { createRef, type SubmitEvent } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { applyTheme } from '#storybook/themes';

import { TextArea } from './index';

const errorColor = 'rgb(220, 53, 69)';

const area = () => page.getByTestId('area').element() as HTMLTextAreaElement;
/** Рамка поля: ближайший предок, она же получает className. */
const frame = () => area().parentElement as HTMLElement;
const height = () => frame().getBoundingClientRect().height;

beforeEach(() => {
	applyTheme('classic');
});

test('TA-1: три строки, тянется только по вертикали', async () => {
	const screen = await render(<div style={{ width: 200 }}><TextArea data-testid='area'/></div>);

	// строки по 18px, отступы 4.5px, рамка 1px
	expect([area().rows, frame().getBoundingClientRect().width, height()]).toEqual([3, 200, 65]);
	expect(getComputedStyle(area()).resize).toBe('vertical');

	await screen.rerender(<div style={{ width: 200 }}><TextArea data-testid='area' rows={5} resize='none'/></div>);
	expect(height()).toBe(101);
	expect(getComputedStyle(area()).resize).toBe('none');
});

test('TA-1: рамка тянется вместе с полем, но не ниже однострочного', async () => {
	await render(<TextArea data-testid='area' rows={1}/>);
	expect(height()).toBe(30);

	// то же делает браузер, когда поле тянут за угол
	area().style.height = '200px';
	expect(height()).toBe(202);

	area().style.height = '5px';
	expect([height(), area().getBoundingClientRect().height]).toEqual([30, 27]);

	applyTheme('probe');
	await expect.poll(height).toBe(48);
});

test('TA-2: Enter переносит строку и не отправляет форму', async () => {
	const onValueChange = vi.fn();
	const onSubmit = vi.fn((event: SubmitEvent) => {
		event.preventDefault();
	});

	await render(<form onSubmit={onSubmit}><TextArea data-testid='area' onValueChange={onValueChange}/></form>);
	await userEvent.keyboard('{Tab}а{Enter}б');

	expect(area().value).toBe('а\nб');
	expect(onValueChange).toHaveBeenLastCalledWith('а\nб');
	expect(onSubmit).not.toHaveBeenCalled();
});

test('TA-3: длинный текст прокручивается внутри', async () => {
	await render(<TextArea data-testid='area' defaultValue={'строка\n'.repeat(20)}/>);

	expect(height()).toBe(65);

	area().scrollTop = 50;
	expect(area().scrollTop).toBe(50);
});

test('общие правила: ошибка красит рамку и под фокусом', async () => {
	await render(<TextArea data-testid='area' invalid/>);
	// иначе цвет прочитается в начале плавного перехода, ещё прежним
	frame().style.transition = 'none';

	expect(getComputedStyle(frame()).borderColor).toBe(errorColor);

	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(area());
	expect(getComputedStyle(frame()).borderColor).toBe(errorColor);
});

test('общие правила: недоступное не получает фокус, только для чтения получает', async () => {
	const onValueChange = vi.fn();

	await render(
		<>
			<TextArea data-testid='area' disabled value='нет' onValueChange={onValueChange}/>
			<TextArea data-testid='readonly' readOnly value='можно' onValueChange={onValueChange}/>
		</>
	);
	expect(getComputedStyle(frame()).opacity).toBe('0.65');

	await userEvent.keyboard('{Tab}я');
	expect(document.activeElement).toBe(page.getByTestId('readonly').element());
	expect(onValueChange).not.toHaveBeenCalled();
});

test('общие правила: подсказка «Введите данные», проп важнее, пустая строка убирает', async () => {
	const screen = await render(<TextArea data-testid='area'/>);

	expect(area().placeholder).toBe('Введите данные');

	await screen.rerender(<TextArea data-testid='area' placeholder='Комментарий'/>);
	expect(area().placeholder).toBe('Комментарий');

	await screen.rerender(<TextArea data-testid='area' placeholder=''/>);
	expect(area().placeholder).toBe('');
});

test('общие правила: значение от страницы не вызывает onValueChange, null показан пустым', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<TextArea data-testid='area' value={null} onValueChange={onValueChange}/>);

	expect(area().value).toBe('');

	await screen.rerender(<TextArea data-testid='area' value='а' onValueChange={onValueChange}/>);
	expect(area().value).toBe('а');
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.keyboard('{Tab}{Control>}{End}{/Control}{Backspace}');
	expect(onValueChange.mock.calls).toEqual([['']]);
});

test('общие правила: пробелы и пустые строки по краям сохраняются', async () => {
	const onValueChange = vi.fn();

	await render(<TextArea data-testid='area' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}{Enter} а {Enter}{Tab}');

	expect(area().value).toBe('\n а \n');
	expect(onValueChange).toHaveBeenLastCalledWith('\n а \n');
});

test('переносы \\r\\n с сервера не сбивают курсор, после правки остаётся \\n', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<TextArea data-testid='area' value={'аб\r\nвг'} onValueChange={onValueChange}/>);

	area().focus();
	area().setSelectionRange(1, 1);
	await screen.rerender(<TextArea data-testid='area' rows={4} value={'аб\r\nвг'} onValueChange={onValueChange}/>);
	expect(area().selectionStart).toBe(1);

	await userEvent.keyboard('я');
	expect(onValueChange.mock.calls).toEqual([['аяб\nвг']]);
});

test('Field подписывает поле, подсвечивает его и узнаёт о правке', async () => {
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Заполните комментарий' onErrorClear={onErrorClear}>
			<Field.Label>Комментарий</Field.Label>
			<Field.Control><TextArea data-testid='area'/></Field.Control>
		</Field.Root>
	);
	frame().style.transition = 'none';
	expect(page.getByRole('textbox', { name: 'Комментарий' }).element()).toBe(area());
	expect(getComputedStyle(frame()).borderColor).toBe(errorColor);

	await page.getByText('Комментарий', { exact: true }).click();
	await userEvent.keyboard('а');
	expect(onErrorClear).toHaveBeenCalledOnce();
});

test('className уходит на рамку, ref, onInput и остальное на textarea', async () => {
	const onInput = vi.fn();
	const ref = createRef<HTMLTextAreaElement>();

	await render(<TextArea data-testid='area' ref={ref} className='narrow' name='comment' maxLength={2} onInput={onInput}/>);
	expect(ref.current).toBe(area());
	expect([frame().classList.contains('narrow'), area().classList.contains('narrow'), area().name])
		.toEqual([true, false, 'comment']);

	await userEvent.keyboard('{Tab}абв');
	expect(area().value).toBe('аб');
	expect(onInput).toHaveBeenCalledTimes(2);
});
